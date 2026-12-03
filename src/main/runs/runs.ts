import { spawn, type ChildProcess, type StdioOptions } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { closeSync, openSync, readSync, rmSync, writeFileSync } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import type { Readable } from 'node:stream';
import { StringDecoder } from 'node:string_decoder';
import { terminateGroup } from '../pty/shell';
import { ownSession } from '../pty/leftovers';
import { fsFailure, log } from '../logs/log';
import { formatDuration } from '../files/stamp';
import { PANEL_CONTROL_CAP } from '../../shared/panels';

/**
 * Runs a script the app starts on its own behalf, a panel's command or a plugin's script, and makes sure it is gone.
 *
 * NON-INTERACTIVE, SPAWN AND READ: no pty, a cap on the output and a timeout on the run, its own files made for it and removed at its end.
 * A process that never exits by design (a dev server, a watcher) is not a run.
 */

/** Who started a run: what its log lines are filed under, and which runs a closed macOS window stops. */
export type RunArea = 'panel' | 'plugin';

/** The stops this module makes itself; a caller adds reasons of its own. */
type OwnStop = 'timeout' | 'truncated' | 'quit';

/** The files a run is given, by what each is called in the log and in its name. */
type RunFileKind = 'control' | 'sessions' | 'records';

export interface RunSpec {
  area: RunArea;
  /** Names it in the log: a panel's entry id, a plugin's name. */
  name: string;
  file: string;
  args: string[];
  cwd: string;
  env: Record<string, string>;
  stdio: StdioOptions;
  /** Which of the child's descriptors carry what it prints, and as what. */
  pipes: readonly (readonly [number, 'output' | 'stderr'])[];
  /**
   * Files made for this run alone, each named to it in its variable, in this order, and removed at its end.
   * A `control` file is read back first, and its first bytes reach the end event.
   * One that cannot be made is left out and the run goes ahead, unless it is `required`, when the run does not start and its end says why.
   */
  files: readonly { kind: RunFileKind; variable: string; content: string; required?: boolean }[];
  capBytes: number;
  timeoutMs: number;
}

/** How a run ended: by itself, or never started (`exit`), or because something stopped it (`stopped`). */
export type RunEnd<R extends string> =
  | { kind: 'exit'; code: number | null; signal: string | null; error?: string; control?: string }
  | { kind: 'stopped'; reason: R | OwnStop; control?: string };

/** What a run tells its starter, in order: any number of `output`, at most one `truncated`, then exactly one `end`; nothing after it. */
export interface RunHandlers<R extends string> {
  output(kind: 'output' | 'stderr', text: string): void;
  truncated(): void;
  end(event: RunEnd<R>): void;
}

export interface ScriptRun<R extends string> {
  /** Ask it to leave, and kill it if it does not; false when it was already stopped or had exited, and nothing was asked. */
  stop(reason: R | OwnStop): boolean;
}

interface Run {
  spec: RunSpec;
  on: RunHandlers<string>;
  child: ChildProcess;
  /** Bytes forwarded so far, against the cap. */
  bytes: number;
  /** Set when the app ends the run, so its exit reports as `stopped` with this reason rather than as `exit`. */
  stopReason: string | null;
  /** The process is gone (its `exit` fired); the one fact the escalation reads. */
  exited: boolean;
  /** The end has been told; nothing more is. */
  finished: boolean;
  timeout: NodeJS.Timeout;
  /** When it was spawned, for how long a failed run lasted. */
  started: number;
  /** Its files still on disk, in the order they were made; the control file leaves as the end reads it. */
  files: { kind: RunFileKind; file: string }[];
}

/** Every run whose process has not exited: what the quit sweep signals. */
const live = new Set<Run>();

/** Set once the app is quitting (`closeRuns`), for a starter to refuse what is asked of it after. */
let closed = false;

/**
 * A run's end, as the log says it — failures only, since a panel runs on every tab switch and a clean run is not news.
 * Its name, never its command line or output, which are the user's own.
 */
function logRunEnd(run: Run, event: RunEnd<string>): void {
  const { area, name, timeoutMs } = run.spec;
  const after = `after ${formatDuration(Date.now() - run.started)}`;
  if (event.kind === 'stopped' && event.reason === 'timeout') log('warn', area, `${name} still running at ${formatDuration(timeoutMs)}, stopped`);
  else if (event.kind === 'stopped' && event.reason === 'truncated') log('info', area, `${name} printed more than the cap, stopped ${after}`);
  else if (event.kind === 'exit' && event.error !== undefined) log('warn', area, `${name} could not run: ${event.error}`);
  else if (event.kind === 'exit' && (event.code !== 0 || event.signal !== null)) {
    log('warn', area, `${name} failed: code ${event.code}${event.signal ? `, signal ${event.signal}` : ''}, ${after}`);
  }
}

/**
 * A fresh file of a run's own, holding `content`; created exclusively and readable by the user alone, since the temp folder can be shared with other users of the machine (`/tmp` on Linux).
 * Null when it cannot be made, and the run goes ahead without one.
 * The run's end removes it; a crash, a quit in the second a run's end can take, or a write that fails partway leaves it behind for the system to clear.
 */
function makeRunFile(spec: RunSpec, kind: RunFileKind, content: string): string | null {
  const file = path.join(os.tmpdir(), `claude-ui-${kind}-${randomUUID()}`);
  try {
    writeFileSync(file, content, { flag: 'wx', mode: 0o600 });
    return file;
  } catch (error) {
    log('warn', spec.area, `${spec.name} runs without a ${kind} file: ${fsFailure(error) ?? 'it could not be made'}`);
    return null;
  }
}

/** Remove a run's file, saying so in the log when it cannot be: a script may have put a folder in its place. */
function dropRunFile(spec: RunSpec, file: string, kind: RunFileKind): void {
  try {
    rmSync(file, { force: true });
  } catch (error) {
    log('warn', spec.area, `${spec.name} ${kind} file not removed: ${fsFailure(error) ?? 'it could not be'}`);
  }
}

/** What the run wrote to its control file, its first bytes up to the cap, or null for nothing; read only once, and removed then, which never throws out of a run's end. */
function takeControl(run: Run): string | null {
  const at = run.files.findIndex((made) => made.kind === 'control');
  if (at < 0) return null;
  const { file } = run.files.splice(at, 1)[0]!;
  try {
    const fd = openSync(file, 'r');
    try {
      const buffer = Buffer.alloc(PANEL_CONTROL_CAP);
      const read = readSync(fd, buffer, 0, PANEL_CONTROL_CAP, 0);
      return read === 0 ? null : buffer.subarray(0, read).toString('utf8');
    } finally {
      closeSync(fd);
    }
  } catch (error) {
    // A script that removed its own file has said nothing; anything else is worth a line.
    const failure = fsFailure(error);
    if (failure) log('warn', run.spec.area, `${run.spec.name} control file unreadable: ${failure}`);
    return null;
  } finally {
    dropRunFile(run.spec, file, 'control');
  }
}

function finish(run: Run, event: RunEnd<string>): void {
  if (run.finished) return;
  logRunEnd(run, event);
  const control = takeControl(run);
  for (const { file, kind } of run.files.splice(0)) dropRunFile(run.spec, file, kind);
  run.on.end(control !== null ? { ...event, control } : event);
  run.finished = true;
  clearTimeout(run.timeout);
}

/** End a run: ask the group to leave and kill it if it does not, reading whether it left from the child's own exit. */
function stopRun(run: Run, reason: string): boolean {
  if (run.stopReason !== null || run.exited) return false;
  run.stopReason = reason;
  if (run.child.pid !== undefined) terminateGroup(run.child.pid, () => !run.exited);
  return true;
}

/** Forward a run's output as it comes, within the cap, and its end once the output and the process are both done. */
function forward(current: Run): void {
  const { child, spec, on } = current;
  // One decoder per pipe across its chunks, so a multibyte character split between two reads still decodes.
  const pipes = spec.pipes.map(([fd, kind]) => ({ stream: child.stdio[fd] as Readable, kind, decoder: new StringDecoder('utf8') }));
  const tell = (kind: 'output' | 'stderr', text: string): void => {
    if (text && !current.finished) on.output(kind, text);
  };
  for (const { stream, kind, decoder } of pipes) {
    stream.on('data', (chunk: Buffer) => {
      // One cap for the run, whichever pipe the bytes came down.
      if (current.bytes >= spec.capBytes || current.finished) return;
      const room = spec.capBytes - current.bytes;
      const kept = chunk.length > room ? chunk.subarray(0, room) : chunk;
      current.bytes += kept.length;
      tell(kind, decoder.write(kept));
      if (current.bytes >= spec.capBytes) {
        on.truncated();
        stopRun(current, 'truncated');
      }
    });
  }
  child.on('error', (error) => {
    current.exited = true;
    live.delete(current);
    finish(current, { kind: 'exit', code: null, signal: null, error: error.message });
  });
  const ended = (code: number | null, signal: NodeJS.Signals | null): void => {
    for (const { kind, decoder } of pipes) tell(kind, decoder.end());
    if (current.stopReason !== null) finish(current, { kind: 'stopped', reason: current.stopReason });
    else finish(current, { kind: 'exit', code, signal });
  };
  // `close` is the end of the OUTPUT, which is when the final line has been forwarded; `exit` is the end of the PROCESS, which is what the escalation reads.
  // The two part when something the script started outlives it holding a pipe (a daemon it forked): the leader is gone, so nothing may be signalled any more, and after a moment the pipes are closed from this end so the starter is not left waiting on a process that is not the one it ran.
  let closedPipes = false;
  child.on('close', (code, signal) => {
    closedPipes = true;
    ended(code, signal);
  });
  child.on('exit', (code, signal) => {
    current.exited = true;
    live.delete(current);
    setTimeout(() => {
      if (closedPipes) return;
      for (const { stream } of pipes) stream.destroy();
      ended(code, signal);
    }, 1000);
  });
}

/**
 * Start a run with its files and its environment.
 * Null when it could not start, a required file missing or the spawn refusing before there was a process, such as a value Node will not put in an environment: its files are gone, and `on.end` has heard it as a run that could not start, rather than nothing and a busy mark for good.
 */
export function startRun<R extends string>(spec: RunSpec, on: RunHandlers<R>): ScriptRun<R> | null {
  const files: Run['files'] = [];
  const env = { ...spec.env };
  for (const { kind, variable, content, required } of spec.files) {
    const file = makeRunFile(spec, kind, content);
    if (file === null && required === true) {
      for (const made of files) dropRunFile(spec, made.file, made.kind);
      const message = `its ${kind} file could not be made`;
      log('warn', spec.area, `${spec.name} not run: ${message}`);
      on.end({ kind: 'exit', code: null, signal: null, error: message });
      return null;
    }
    if (file === null) continue;
    files.push({ kind, file });
    env[variable] = file;
  }
  let child: ChildProcess;
  try {
    // `detached` puts the child in a session of its own, so its pid is a group id the stop can signal (shell.ts).
    child = spawn(spec.file, spec.args, { cwd: spec.cwd, env, detached: true, stdio: spec.stdio });
    ownSession(child.pid);
  } catch (error) {
    for (const { file, kind } of files) dropRunFile(spec, file, kind);
    const message = error instanceof Error ? error.message : String(error);
    log('warn', spec.area, `${spec.name} could not run: ${message}`);
    on.end({ kind: 'exit', code: null, signal: null, error: message });
    return null;
  }
  const current: Run = {
    spec,
    on,
    child,
    bytes: 0,
    stopReason: null,
    exited: false,
    finished: false,
    timeout: setTimeout(() => stopRun(current, 'timeout'), spec.timeoutMs),
    started: Date.now(),
    files,
  };
  live.add(current);
  forward(current);
  return { stop: (reason) => stopRun(current, reason) };
}

/** Stop every run of `area` that is still going, superseded ones included, down the same path as any other stop. */
export function stopRuns(area: RunArea): void {
  for (const current of [...live]) if (current.spec.area === area) stopRun(current, 'quit');
}

/** Stop every run as the app quits; a starter asks `runsClosed` and refuses whatever is asked of it after. */
export function closeRuns(): void {
  closed = true;
  for (const current of [...live]) stopRun(current, 'quit');
}

export function runsClosed(): boolean {
  return closed;
}

/** How many runs have not exited yet, for the quit to wait on. */
export function liveRuns(): number {
  return live.size;
}
