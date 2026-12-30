import type { PanelContext } from '@ortho-code/claude-ui-plugin-kit';
import { ipcMain, type WebContents } from 'electron';
import * as pty from 'node-pty';
import { existsSync, readlinkSync } from 'node:fs';
import { BIN_VARIABLE } from '../command/launcher';
import { commandBinDir } from '../paths';
import { SCOPE_ENV, TAB_ENV, statusSettingsFile } from '../status/hooks';
import { inheritedEnv, loginShell, shellCommand, terminateGroup } from './shell';
import { ownSession } from './leftovers';
import { ClaudeSelection } from './claude-selection';
import { contextEnv } from '../panels/panels';
import { flagNames, parseLaunchFlags } from '../../shared/config/flags';
import { settingsNow } from '../config/settings';
import { log } from '../logs/log';
import { formatDuration } from '../files/stamp';
import type { RunningElsewhere, TerminalLaunch } from '../../shared/types';
import { runningElsewhere } from './running-elsewhere';
import type { ShellFolder } from '../panels/panel-data';
import { ID_PATTERN } from '../../shared/panels';

const terminals = new Map<number, pty.IPty>();
/** Sessions asked to leave since they started, so their exit is logged as asked for. */
const asked = new Set<number>();
/** Sessions whose ask is still pressing, so a second ask cannot add presses to the first. */
const pressing = new Set<number>();
/** Sessions being forced out, so a second force cannot restart the escalation behind the first. */
const forced = new Set<number>();
/** What stands selected in each terminal's claude, which takes the first press of an ask to leave for itself. */
const selections = new Map<number, ClaudeSelection>();
/**
 * The panels' plain shells, which are asked to leave with `SIGHUP` rather than `SIGTERM`.
 * MEASURED for bash, zsh and dash: an interactive login shell in a pty was still there 5 s after `SIGTERM` to its group, and gone at once after `SIGHUP`, idle or with a command running in it — so with `SIGTERM` every shell waited out the grace for its `SIGKILL`, and held up the quit for as long.
 * A running command goes because the shell passes the `SIGHUP` on to it, in a process group of its own that the group signal does not reach; one that ignores `SIGHUP` outlives the shell, as it outlived `SIGTERM` before.
 */
const shells = new Set<number>();
/** Which panel's shell each one is, by terminal id: its entry and its own id there, so the quit can keep where it was (`shellFolders`). */
const shellOwners = new Map<number, ShellOwner>();
/** The file each panel's shell was started as, by terminal id, which is what it reports as running while nothing else does (`foreground`). */
const shellFiles = new Map<number, string>();

/** A path's last part. */
const lastPart = (name: string): string => name.split('/').filter(Boolean).pop() ?? name;

/** A name as a command is shown by: a bare path by its last part, anything else as it is, since a title such as `npm run lint src/main` has a `/` in its arguments. */
const shownName = (name: string): string => (name.startsWith('/') && !name.includes(' ') ? lastPart(name) : name);

/**
 * What runs in the foreground of a panel's shell besides the shell itself, by the name node-pty reports for the terminal's foreground process group, or null when only the shell does, for no live shell, and where nothing can be read.
 * MEASURED 2026-10-16 with bash on Linux: an idle shell reports the file it was started as (`/bin/bash`), a command its own name (`sleep`, `vi`; the first of a pipeline), npm its title with its arguments (`npm run lint src/main`), a node script node's full path, and a nested `bash` reads `bash`.
 * On macOS node-pty reports the executable's own name instead, so `npm run lint` would read as `node` there, and can report nothing at all (from its source, not measured).
 * Compared by last part, so a nested shell of the same name reads as nothing running.
 * A command in the background (`sleep 100 &`) is not the foreground, so it reads as nothing running.
 */
export function foreground(id: number): string | null {
  const proc = terminals.get(id);
  const file = shellFiles.get(id);
  if (!proc || file === undefined) return null;
  let reported: unknown;
  try {
    reported = proc.process;
  } catch {
    return null;
  }
  if (typeof reported !== 'string' || reported === '') return null;
  const name = shownName(reported);
  return lastPart(name) === lastPart(file) ? null : name;
}
let nextId = 1;

/** A panel's shell, as the panel names it: its entry's id, and its own id among that panel's shells. */
export interface ShellOwner {
  entryId: string;
  shellId: string;
}

const isOwner = (value: unknown): value is ShellOwner =>
  typeof value === 'object' && value !== null && typeof (value as ShellOwner).entryId === 'string' && ID_PATTERN.test((value as ShellOwner).entryId) && typeof (value as ShellOwner).shellId === 'string' && (value as ShellOwner).shellId !== '';

/**
 * The folder a process is in now, or null where it cannot be read: from `/proc`, so on Linux only, and only while the process runs.
 * Null too for a folder removed since the process went into it, which is no folder to start in (`/proc` then reads it with " (deleted)" after it).
 */
export function folderOf(pid: number): string | null {
  if (process.platform !== 'linux') return null;
  try {
    const folder = readlinkSync(`/proc/${pid}/cwd`);
    return existsSync(folder) ? folder : null;
  } catch {
    return null;
  }
}

/**
 * Where every panel's shell is now, read before the quit ends them, which is the last moment it can be: a `cd` changes nothing the app sees, and once the shell has gone so has its folder.
 * Empty where it cannot be read (`folderOf`), and for a shell that has already gone.
 */
export function shellFolders(): ShellFolder[] {
  const found: ShellFolder[] = [];
  for (const [id, owner] of shellOwners) {
    const proc = terminals.get(id);
    const folder = proc ? folderOf(proc.pid) : null;
    if (folder !== null) found.push({ ...owner, folder });
  }
  return found;
}

/** How far apart the presses of an ask to leave are: inside the window in which claude takes a second Ctrl-C as "exit". */
const PRESS_GAP_MS = 400;

/**
 * Ask a session to leave the way it is left in a terminal, and wait for it to go, however long that takes.
 *
 * Ctrl-C twice is claude's own way out from its prompt; `thirdPress` adds one in front, which the caller asks for where it takes the first press to go elsewhere, as for a session it takes to be mid-turn, whose turn the first press interrupts instead.
 * Text selected in claude's screen takes a press of its own, in front of any other: claude only clears the selection on it, and interrupts no turn (measured on claude 2.1.358: two presses at its prompt, and three mid-turn, left it running, and one more each time ended it).
 * NO DEADLINE, deliberately: claude can answer an exit with a question — a worktree with changes asks whether to keep it — and waits for the answer (still asking after 15 s, the longest measured), and nothing it sends tells asking from slow.
 * A timer here once sent `SIGTERM` 1.8 s after the first press, which killed that question, and ended every stop of a session mid-turn, which the two presses alone did not end in either run probed.
 * So a session that has not gone is the user's to force (`forceOut`).
 * The presses are bytes written to the pty, which claude reads as keys while it holds the terminal in raw mode.
 * Only one ask presses at a time, since presses added to a question already on screen would answer it; once they are done, another ask presses again, because Esc at that question calls the exit off and the session works on.
 */
function askToLeave(id: number, thirdPress: boolean): void {
  const proc = terminals.get(id);
  if (!proc || pressing.has(id) || forced.has(id)) return;
  asked.add(id);
  pressing.add(id);
  const selected = selections.get(id)?.stands ?? false;
  // The presses go past `terminal:input`, so what they clear is dropped here.
  selections.delete(id);
  const presses = 2 + (thirdPress ? 1 : 0) + (selected ? 1 : 0);
  log('info', 'terminal', `${id} asked to leave, Ctrl-C ${presses} times${selected ? ', one for the text selected in it' : ''}`);
  proc.write('\x03');
  for (let press = 1; press < presses; press++) {
    setTimeout(() => {
      // Gone already: a key sent after the exit would reach nothing, or a pty node-pty has closed.
      if (terminals.has(id)) proc.write('\x03');
      if (press === presses - 1) pressing.delete(id);
    }, press * PRESS_GAP_MS);
  }
}

/**
 * End a session or a shell outright, and make sure it actually ended: `SIGTERM` to the group, `SIGHUP` for a panel's shell (`shells`), and `SIGKILL` for anything still there after the grace period.
 *
 * ONE implementation for every way a process here is ended without being asked — a forced stop, a panel shell's stop, and the sweep at app quit.
 * They used to differ, and each sent a single signal and forgot the process: `SIGHUP` by default, which a Node program is entitled to decline, leaving the app certain it had stopped something that was still running.
 * Whether it worked is read from `terminals`, which only the pty's own exit removes from — so the escalation is driven by the process actually being gone, not by having sent something.
 * A session already asked to leave can still be forced: that is what forcing is for.
 */
function forceOut(id: number): void {
  const proc = terminals.get(id);
  if (!proc || forced.has(id)) return;
  forced.add(id);
  log('info', 'terminal', `${id} stopping`);
  terminateGroup(proc.pid, () => terminals.has(id), shells.has(id) ? 'SIGHUP' : 'SIGTERM');
}

/**
 * What anything in a pty gets: the inherited environment, advertising what the frontend xterm draws.
 * 24-bit colour, so claude emits its full TUI styling (e.g. the select-menu highlight) instead of a degraded fallback.
 * Hyperlinks (OSC 8), so claude sends a link as one, which opens whole from every row it breaks it over; nothing xterm sets names a terminal claude recognises as taking them, and claude's own `hyperlinks` setting still wins.
 */
function ptyEnv(): Record<string, string> {
  const env = inheritedEnv();
  env.COLORTERM = 'truecolor';
  env.FORCE_HYPERLINK = '1';
  return env;
}

/** A session's environment: a pty's, marked as claude-ui's so the status hook reports it. */
function sessionEnv(): Record<string, string> {
  const env = ptyEnv();
  env[SCOPE_ENV] = '1';
  env[BIN_VARIABLE] = commandBinDir;
  return env;
}

/**
 * Give a spawned pty an id, route its output and exit to the window that asked, and record it as live.
 * ONE place for a session's `claude` and a panel's shell alike, so both are stopped by the same escalation and swept at quit by the same pass — and logged the same way, `what` saying which it is.
 */
function spawnPty(sender: WebContents, what: string, file: string, args: string[], cwd: string, env: Record<string, string>): number {
  const id = nextId++;
  const started = Date.now();
  const proc = pty.spawn(file, args, {
    // xterm.js speaks 256-colour/truecolor; the old 'xterm-color' (8-colour) terminfo made claude pick a degraded palette for its TUI.
    name: 'xterm-256color',
    cols: 80,
    rows: 24,
    cwd,
    env,
  });
  ownSession(proc.pid);
  terminals.set(id, proc);
  // The pid is what the stop escalation's own lines name (shell.ts), so it is here to match them against.
  log('info', 'terminal', `${id} started, pid ${proc.pid}: ${what} in ${cwd}`);
  proc.onData((data) => {
    if (!sender.isDestroyed()) sender.send('terminal:data', id, data);
  });
  // The pty's own exit is the ONE place a session is recorded as over.
  // Everything that stops one reads this rather than assuming its signal worked.
  proc.onExit(({ exitCode, signal }) => {
    const expected = asked.has(id) || forced.has(id);
    terminals.delete(id);
    asked.delete(id);
    pressing.delete(id);
    forced.delete(id);
    selections.delete(id);
    shells.delete(id);
    shellOwners.delete(id);
    shellFiles.delete(id);
    // An exit nobody asked for, with a failing code, is the one worth finding again; a stop's code is whatever the signal left.
    const how = `code ${exitCode}${signal ? `, signal ${signal}` : ''}, after ${formatDuration(Date.now() - started)}`;
    log(expected || exitCode === 0 ? 'info' : 'warn', 'terminal', `${id} ended: ${how}${expected ? ', as asked' : ''}`);
    // The signal goes along: node-pty reports a death by a signal claude cannot catch, SIGKILL or a native crash, with code 0, which alone reads as claude leaving on its own.
    if (!sender.isDestroyed()) sender.send('terminal:exit', id, exitCode, signal ?? 0);
  });
  return id;
}

/**
 * How a session's start reads in the log: which kind of start, the sessions involved, and the user's own flags by NAME.
 * A session's name and a worktree's are the user's words, like its prompts, so neither is written; nor is a flag's value.
 */
export function describeLaunch(launch: TerminalLaunch, extra: string[]): string {
  let what: string;
  if (launch.fork && launch.resumeSessionId) what = `fork ${launch.sessionId ?? '(no id)'} of ${launch.resumeSessionId}`;
  else if (launch.resumeSessionId) what = `resume ${launch.resumeSessionId}`;
  else what = `new session ${launch.sessionId ?? '(no id)'}`;
  if (launch.despiteElsewhere) what += ', though another claude runs it';
  if (launch.worktree !== undefined) what += ', in a new worktree';
  // That there is one, never what it says.
  if (launch.prompt) what += ', with a first prompt';
  const names = flagNames(extra);
  if (names.length > 0) what += `, flags ${names.join(' ')}`;
  return what;
}

/** Set once the app is quitting (`closeTerminals`): the window can still ask for a start while the quit waits, and nothing would stop that one. */
let closed = false;

/** A start refused because the app is quitting, logged before the renderer is told. */
function refuseClosed(what: string): never {
  log('info', 'terminal', `${what} not started: the app is quitting`);
  throw new Error('QUITTING');
}

/** A start refused because its folder is not there, logged before the renderer is told. */
function refuseMissing(cwd: string): never {
  log('warn', 'terminal', `refused to start: ${cwd ? `${cwd} is not there` : 'no folder given'}`);
  throw new Error(`MISSING_CWD:${cwd}`);
}

/**
 * A resume refused because another claude runs the session already, logged before the renderer is told.
 * Two claudes on one session each write their own copy of its transcript, and once one of them enters or leaves a worktree the copies land in two folders and grow apart.
 */
function refuseElsewhere(id: string, found: RunningElsewhere): never {
  log('info', 'terminal', `resume ${id} not started: it runs in ${found.where} already`);
  throw new Error(`RUNS_ELSEWHERE:${JSON.stringify(found)}`);
}

/** What a session is launched with: the renderer's request plus the parts only the main process knows. */
export interface LaunchOptions extends TerminalLaunch {
  /** claude-ui's own settings file, or null when it has not been written yet. */
  settingsFile: string | null;
  /**
   * The user's default flags, already parsed (see flags.ts).
   * Appended last.
   */
  extra?: string[];
}

/**
 * The argument list handed to `claude`, in order.
 *
 * These are real argv entries, never a shell string, so nothing here needs quoting or escaping: a name with a space or an apostrophe, and macOS's `~/Library/Application Support` path, all arrive as one argument each.
 * Pure so it can be tested without spawning anything.
 */
export function claudeArgs(opts: LaunchOptions): string[] {
  const args: string[] = [];
  // Load claude-ui's status hooks from its own settings file (merges with the user's ~/.claude hooks) so we never write into the user's settings.json.
  if (opts.settingsFile) args.push('--settings', opts.settingsFile);
  // The id the session is CREATED under, so the app never has to ask claude which session a tab is running.
  // claude documents this as `<uuid>` and refuses an id that is already in use, so the caller passes one only for a session that does not exist yet — a uuid it minted, never a value read back off disk.
  if (opts.sessionId) args.push('--session-id', opts.sessionId);
  // Session ids are filename-derived; only pass through safe characters.
  // The first character must be alphanumeric: `-` is legal later in an id, but an id that STARTS with one would reach claude as a flag rather than as the value of --resume.
  const safeId =
    opts.resumeSessionId && /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(opts.resumeSessionId) ? opts.resumeSessionId : null;
  if (safeId) {
    args.push('--resume', safeId);
    // `--fork-session` copies the resumed transcript into a new session id (a fork); it needs an id to resume from, so it only applies when we have one.
    if (opts.fork) args.push('--fork-session');
  }
  // `--name` sets the session's display name (claude writes it as a custom-title, so the sidebar picks it up).
  if (opts.name) args.push('--name', opts.name);
  // `-w` starts the session in a new git worktree: a non-empty string names it, `''` lets claude auto-name, `undefined` means no worktree.
  if (opts.worktree !== undefined) {
    args.push('-w');
    if (opts.worktree) args.push(opts.worktree);
  }
  // The user's own flags go last, so a repeated flag resolves in their favour on any flag claude takes last-wins.
  // The ones that would break the app are refused before they can be saved, so nothing here can displace what is above.
  if (opts.extra) args.push(...opts.extra);
  // The first prompt is the positional argument, after `--` and after everything else: a flag taking several values (`--allowedTools Grep,Glob`) swallows a prompt that follows it without one, and a prompt starting with `-` would read as a flag (both MEASURED 2026-09-29).
  if (opts.prompt) args.push('--', opts.prompt);
  return args;
}

/**
 * What the pty's shell runs (an interactive login shell, see shell.ts — that is what runs the rc files that put mise, direnv and the MCP servers' tools on `PATH`, like a real terminal).
 *
 * `"$@"` is the whole point: the flags reach claude as the shell's positional parameters (passed after this string, with `claude` standing in as `$0`) rather than being interpolated into this command, so no user-supplied value is ever parsed as shell syntax.
 * The `claude-ui` command's folder goes first on `PATH` here, after the rc files, since a login shell's may set `PATH` anew.
 * When claude exits, the shell exits too (no trailing `exec bash`), so the pty closes and the renderer can close the tab instead of leaving a bare shell behind.
 */
const SHELL_COMMAND = `PATH="$${BIN_VARIABLE}:$PATH" claude "$@"`;

export function registerTerminalIpc(): void {
  // Async only for the settings read: the user's default flags live in meta.json, and a session has to be launched with the flags as they are NOW, not as they were when the app started.
  ipcMain.handle('terminal:start', async (event, cwd: string, launch: TerminalLaunch): Promise<number> => {
    // A DIRECTORY THAT IS NOT THERE IS REFUSED, never quietly swapped for the home directory.
    // The old fallback did exactly that, and said nothing: a session whose folder had been removed started in `~`, and then wrote its transcript under the HOME project, so it moved in the sidebar as well.
    // The only visible sign was Claude Code asking for workspace trust on a directory nobody had chosen.
    // HOW OFTEN depends entirely on how somebody works, so it is not worth guessing: on the machine this was written on exactly one resolved directory was missing, because a session that LEAVES a `claude -w` worktree records its original cwd and the reader follows that.
    // Somebody who removes trees while sessions still point INTO them meets it constantly.
    // Refusing here rather than only in the UI, so nothing can reach a spawn by another route.
    if (closed) refuseClosed('session');
    if (!cwd || !existsSync(cwd)) refuseMissing(cwd);
    // A fork only reads the session it resumes, so only a plain resume is checked.
    if (launch.resumeSessionId && !launch.fork && !launch.despiteElsewhere) {
      const found = await runningElsewhere(launch.resumeSessionId);
      if (found) refuseElsewhere(launch.resumeSessionId, found);
    }
    // Guard on the settings file's existence in case the app is mid-startup and installStatusHooks() hasn't written it yet.
    // Flags the settings file gives are checked when they are read, and a refused value is never in force, so these parse; read per start, so an edit of the file counts from the next session on.
    const extra = parseLaunchFlags((await settingsNow()).launchFlags).tokens;
    const claudeFlags = claudeArgs({
      ...launch,
      settingsFile: existsSync(statusSettingsFile) ? statusSettingsFile : null,
      extra,
    });
    // `claude` is `$0`: it names the process in any error the shell itself prints, and it is not passed on to claude.
    const { file: shell, args } = shellCommand(SHELL_COMMAND, claudeFlags, 'claude');
    const env = sessionEnv();
    // Marks the terminal rather than the session, so the hook can still say which tab reported after `/clear` has replaced the session in it.
    if (launch.tabToken) env[TAB_ENV] = launch.tabToken;
    return spawnPty(event.sender, describeLaunch(launch, extra), shell, args, cwd, env);
  });

  // A PLAIN SHELL, for a terminal panel: the same interactive login shell a session runs `claude` in, with nothing to run, so the prompt is the user's own.
  // It gets the panel's context in its environment and NOT the session marker: a `claude` started by hand in it must not report as one of the app's sessions.
  // Same refusal of a missing folder, same pty path, so it is stopped and swept by the same escalation as a session, asked with SIGHUP (`shells`).
  // Async like `terminal:start`, so a refusal reaches the renderer as a rejection either way.
  // Its owner, when the window names one, is which panel's shell it is, so the quit can keep where it was.
  // eslint-disable-next-line @typescript-eslint/require-await -- async for the rejection above, with nothing to await
  ipcMain.handle('terminal:startShell', async (event, cwd: string, context: PanelContext, owner?: unknown): Promise<number> => {
    if (closed) refuseClosed('panel shell');
    if (!cwd || !existsSync(cwd)) refuseMissing(cwd);
    const file = loginShell();
    const id = spawnPty(event.sender, 'panel shell', file, ['-l', '-i'], cwd, { ...ptyEnv(), ...contextEnv(context) });
    shells.add(id);
    shellFiles.set(id, file);
    if (isOwner(owner)) shellOwners.set(id, { entryId: owner.entryId, shellId: owner.shellId });
    return id;
  });

  ipcMain.handle('terminal:foreground', (_event, id: number) => foreground(id));

  ipcMain.on('terminal:input', (_event, id: number, data: string) => {
    const proc = terminals.get(id);
    if (!proc) return;
    const selection = selections.get(id) ?? new ClaudeSelection();
    selections.set(id, selection);
    selection.sent(data, Date.now());
    proc.write(data);
  });

  ipcMain.on('terminal:resize', (_event, id: number, cols: number, rows: number) => {
    terminals.get(id)?.resize(cols, rows);
  });

  // End it now: a forced stop, or a panel shell, which has no exit of its own to be asked through.
  ipcMain.on('terminal:kill', (_event, id: number) => forceOut(id));

  // Ask claude to leave through its own exit, which is where it asks anything it has to; `thirdPress` where the caller takes the first press to go elsewhere.
  ipcMain.on('terminal:close', (_event, id: number, thirdPress: boolean) => askToLeave(id, thirdPress));
}

/** Stop every live session and shell as the app quits, and refuse any start the window asks for after. */
export function closeTerminals(): void {
  closed = true;
  terminateAll('quitting');
}

/**
 * Stop every live session as the app quits, or as its window closes on macOS, where the app stays; `why` is which, for the log.
 * Forced, not asked: the window is going, so a question claude asked on its way out would have nobody to answer it, and a worktree it would have asked about is kept.
 * Down the same path as any other forced stop, so quitting cannot be the one route that leaves something running — `before-quit` delays the quit itself, which is what gives the escalation room to land.
 */
export function terminateAll(why: string): void {
  if (terminals.size > 0) log('info', 'terminal', `${why}: stopping ${terminals.size} terminal${terminals.size === 1 ? '' : 's'}`);
  for (const id of [...terminals.keys()]) forceOut(id);
}

/** How many sessions and shells have not exited yet, for the quit to wait on. */
export function liveTerminals(): number {
  return terminals.size;
}
