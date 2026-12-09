import { ipcMain, type WebContents } from 'electron';
import type { StdioOptions } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { configRoot } from '../paths';
import { resolvePath } from '../config/config';
import { workingTree } from './git-state';
import { inheritedEnv, loginShell, shellCommand, type ShellInvocation } from '../pty/shell';
import { log } from '../logs/log';
import { nodeScript } from '../runs/node-script';
import { runsClosed, startRun, stopRuns, type RunSpec, type ScriptRun } from '../runs/runs';
import { optionEnv } from '../../shared/options';
import { PLUGIN_DATA_VARIABLE } from '../../shared/plugins/contract';
import {
  PANEL_CONTROL_VARIABLE,
  PANEL_SESSIONS_VARIABLE,
  PANEL_VIEW_VARIABLE,
  PANEL_OUTPUT_CAP,
  PANEL_TIMEOUT_MS,
  type PanelContext,
  type PanelRunEvent,
  type PanelRunRequest,
  type PanelSource,
  type PanelStderr,
  type WorkingTree,
  type PanelStopReason,
} from '../../shared/panels';

/**
 * Runs a `command` panel's command and streams what it prints, then makes sure it is gone (runs.ts).
 *
 * NON-INTERACTIVE, SPAWN AND READ: no pty, stdout and stderr in one pipe, a cap on the output and a timeout on the run.
 * A process that never exits by design (a dev server, a watcher) is not this panel type.
 */

/**
 * What the login shell runs for a panel: the command in either form an entry can take, behind a first act that decides where its output goes.
 *
 * The shell is the same interactive login shell a session gets (shell.ts), so `PATH` is identical — and MEASURED without a tty it prints two lines of job-control noise on stderr first, and `logout` on the way out if it is still the parent when the command ends.
 * Both are dealt with by the shape of these lines rather than by filtering text: the shell's own stderr is discarded by the spawn below, the script's first act sends the COMMAND's streams where they belong, and the command is `exec`ed in the shell's place, so nothing is left to say `logout`.
 * MERGED, for a panel that shows what was printed: the command's stderr joins its stdout in the one pipe (`exec 2>&1`), which is also what puts the two streams in true arrival order.
 * APART, for a panel that parses what was printed: the command's stdout and stderr go to pipes of their own, fds 3 and 4, closed again before it runs, and the shell's own stdout is discarded as its stderr is, so nothing an rc file prints can land in front of the result (MEASURED 2026-09-29: rc output on either stream reaches neither pipe).
 * A command LINE is run by a fresh copy of the same shell, so it is parsed as the user typed it; it reaches that shell as `$2`, an argument, never interpolated into either script.
 * A script PATH is `$1`, passed whole: a space in it is nothing to the shell.
 */
const FIRST: Record<PanelStderr, string> = { merged: 'exec 2>&1; ', apart: 'exec 1>&3 2>&4 3>&- 4>&-; ' };
const RUN_LINE = 'exec "$1" -c "$2"';
const RUN_SCRIPT = 'exec "$1"';

/** The spawn's descriptors for each: stdin closed so nothing can wait on it, the shell's own stderr discarded (and, apart, its stdout), and the pipes the first act above writes to. */
const STDIO: Record<PanelStderr, StdioOptions> = { merged: ['ignore', 'pipe', 'ignore'], apart: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] };

/** Which of those descriptors carry what the command prints, and as what (see FIRST). */
const PIPES: Record<PanelStderr, RunSpec['pipes']> = {
  merged: [[1, 'output']],
  apart: [
    [3, 'output'],
    [4, 'stderr'],
  ],
};

/** `$0` for the shell: names the process in any error the shell itself prints. */
const ARG0 = 'claude-ui-panel';

/** What runs through the login shell: every source but a plugin's type's script. */
type ShellSource = Exclude<PanelSource, { plugin: string }>;

/**
 * Whether a plugin's type's script may run, as main knows the plugins: its plugin's data folder when the plugin is in force and the script lies inside a folder of a type it lists, else why not; given by main's start-up.
 */
export type PluginPanelCheck = (plugin: string, script: string) => { data: string } | string;

let pluginPanel: PluginPanelCheck = (plugin) => `${plugin} is not in force`;

/**
 * The exact spawn for a source.
 * Pure, so a test can pin what reaches the shell.
 */
export function panelInvocation(source: ShellSource, stderr: PanelStderr = 'merged'): ShellInvocation {
  if ('command' in source) return shellCommand(FIRST[stderr] + RUN_LINE, [loginShell(), source.command], ARG0);
  return shellCommand(FIRST[stderr] + RUN_SCRIPT, [resolvePath(source.script, 'config')], ARG0);
}

/**
 * A panel command's environment: the session's minus its marker, plus plain-text output and the context.
 *
 * `CLAUDE_UI` is deliberately NOT set — it is what fires the app's status hooks, and a panel that happens to run `claude -p` must not report as a session.
 * `NO_COLOR` and `TERM=dumb` ask for plain text; the renderer strips escape sequences on top for the tools that do not listen.
 */
export function panelEnv(context: PanelContext, options: Record<string, string> = {}): Record<string, string> {
  const env = inheritedEnv();
  delete env.COLORTERM;
  env.NO_COLOR = '1';
  env.TERM = 'dumb';
  return { ...env, ...contextEnv(context), ...optionEnv(options) };
}

/** The context as flat variables, the same set for a command panel's run and a terminal panel's shell. */
export function contextEnv(context: PanelContext): Record<string, string> {
  return {
    CLAUDE_UI_PROJECT_ROOT: context.projectRoot,
    CLAUDE_UI_CWD: context.cwd,
    CLAUDE_UI_SESSION_ID: context.sessionId,
    CLAUDE_UI_CONFIG_ROOT: configRoot,
  };
}

/** The stops a panel makes beyond a run's own. */
type PanelStop = Exclude<PanelStopReason, 'timeout' | 'truncated' | 'quit'>;

interface PanelRun {
  entryId: string;
  token: string;
  sender: WebContents;
  /** Superseded by a re-run: the entry's surface belongs to the new run, so this one says nothing more. */
  muted: boolean;
  /** Null until the spawn has taken, and for good when it refused. */
  run: ScriptRun<PanelStop> | null;
}

/**
 * The current run per entry.
 * A superseded run leaves this map at once and lives on only in its own closures until its process is gone.
 */
const runs = new Map<string, PanelRun>();

function emit(current: PanelRun, event: PanelRunEvent): void {
  if (current.muted || current.sender.isDestroyed()) return;
  current.sender.send('panel:run', current.entryId, current.token, event);
}

/**
 * The spawn for a source: a plugin's type's script on the app's own Node (`nodeScript`), with its plugin's data folder, its stdout its output and its stderr apart or, merged, its output too; any other through the login shell (`panelInvocation`).
 * Merged here is two pipes read as one, each chunk as it arrives, where the shell's `exec 2>&1` is one pipe in true order: a line a script writes to both may cross.
 * Exported for the tests.
 */
export function panelSpawn(source: PanelSource, stderr: PanelStderr, data: string | null): Pick<RunSpec, 'file' | 'args' | 'stdio' | 'pipes'> & { env: Record<string, string> } {
  if (!('plugin' in source)) return { ...panelInvocation(source, stderr), env: {}, stdio: STDIO[stderr], pipes: PIPES[stderr] };
  const node = nodeScript(source.script);
  const pipes: RunSpec['pipes'] = stderr === 'merged' ? node.pipes.map(([fd]) => [fd, 'output'] as const) : node.pipes;
  return { ...node, pipes, env: { ...node.env, ...(data === null ? {} : { [PLUGIN_DATA_VARIABLE]: data }) } };
}

/** The run for an entry's request: what it spawns, with its files and its environment; `data` is a plugin's type's data folder. */
function panelSpec(request: PanelRunRequest, stderr: PanelStderr, data: string | null): RunSpec {
  const spawn = panelSpawn(request.source, stderr, data);
  const env = { ...panelEnv(request.context, request.options), ...spawn.env };
  // A list panel's view, set even when empty, as the session id is; a kind without views asks with none and its run is given none.
  if (request.view !== undefined) env[PANEL_VIEW_VARIABLE] = request.view;
  return {
    area: 'panel',
    name: request.entryId,
    file: spawn.file,
    args: spawn.args,
    cwd: request.context.cwd,
    env,
    stdio: spawn.stdio,
    pipes: spawn.pipes,
    files: [{ kind: 'control', variable: PANEL_CONTROL_VARIABLE, content: '' }, ...(request.sessions === undefined ? [] : [{ kind: 'sessions' as const, variable: PANEL_SESSIONS_VARIABLE, content: request.sessions }])],
    capBytes: PANEL_OUTPUT_CAP,
    timeoutMs: PANEL_TIMEOUT_MS,
  };
}

/** Start a run for an entry, stopping the one it replaces first; once the app is quitting, none starts, and the panel hears it as one the quit stopped. */
export function run(sender: WebContents, request: PanelRunRequest): void {
  const tell = (event: PanelRunEvent): void => {
    if (!sender.isDestroyed()) sender.send('panel:run', request.entryId, request.token, event);
  };
  if (runsClosed()) {
    log('info', 'panel', `${request.entryId} not run: the app is quitting`);
    tell({ kind: 'stopped', reason: 'quit' });
    return;
  }
  const previous = runs.get(request.entryId);
  if (previous) {
    runs.delete(request.entryId);
    if (previous.run?.stop('rerun')) previous.muted = true;
  }
  const { cwd } = request.context;
  // Refused rather than left to the spawn, whose error would name the shell rather than the folder.
  if (!cwd || !existsSync(cwd)) {
    const error = `${cwd || 'the context directory'} is not there`;
    log('warn', 'panel', `${request.entryId} refused: ${error}`);
    tell({ kind: 'exit', code: null, signal: null, error });
    return;
  }
  // A plugin's type runs only while its plugin is in force, and only a script of a type it lists.
  let data: string | null = null;
  if ('plugin' in request.source) {
    const checked = pluginPanel(request.source.plugin, request.source.script);
    if (typeof checked === 'string') {
      log('warn', 'panel', `${request.entryId} refused: ${checked}`);
      tell({ kind: 'exit', code: null, signal: null, error: checked });
      return;
    }
    data = checked.data;
    mkdirSync(data, { recursive: true });
  }
  // Anything but `apart` is the one pipe, as every run was before the choice existed.
  const stderr: PanelStderr = request.stderr === 'apart' ? 'apart' : 'merged';
  const current: PanelRun = { entryId: request.entryId, token: request.token, sender, muted: false, run: null };
  current.run = startRun<PanelStop>(panelSpec(request, stderr, data), {
    output: (kind, text) => emit(current, { kind, text }),
    truncated: () => emit(current, { kind: 'truncated' }),
    end: (event) => {
      emit(current, event);
      if (runs.get(current.entryId) === current) runs.delete(current.entryId);
    },
  });
  if (current.run !== null) runs.set(request.entryId, current);
}

/** Stop an entry's current run, because its panel was hidden or removed. */
export function stop(entryId: string): void {
  runs.get(entryId)?.run?.stop('request');
}

/** Stop every panel run that is still going as its window closes on macOS, where the app stays and a window opened again runs its panels afresh, down the same path as any other stop. */
export function stopAllPanels(): void {
  stopRuns('panel');
}

/** The working tree at `dir`, which a panel that watches git asks before it runs; once the app is quitting no run follows, so git is not asked. */
function treeOf(dir: string): Promise<WorkingTree> {
  return runsClosed() ? Promise.resolve({ kind: 'failed', error: 'the app is quitting' }) : workingTree(dir);
}

/** `check` says whether a plugin's type's script may run. */
export function registerPanelsIpc(check: PluginPanelCheck): void {
  pluginPanel = check;
  ipcMain.on('panel:run', (event, request: PanelRunRequest) => run(event.sender, request));
  ipcMain.on('panel:stop', (_event, entryId: string) => stop(entryId));
  ipcMain.handle('panel:tree', (_event, dir: string) => treeOf(dir));
}
