import type { DiffBases } from './diff.js';
import type { LogLevel } from './log.js';

/**
 * A PLUGIN'S MAIN CODE, as its two halves see it: what `activate(host)` is handed, and the calls and events between it and the window code, each typed by the plugin's own declaration of them.
 */

/** The main-side end: answer the window's calls by the handlers registered by name, and send it events. */
export interface MainEnd {
  handle(method: string, fn: (...args: unknown[]) => unknown): void;
  send(event: string, ...args: unknown[]): void;
}

/** What a plugin's main code is handed as `activate(host)`: its name and its data folder, its end of the window's port, and the app's log, where a line is said with the plugin. */
export interface HostApi {
  readonly plugin: { name: string; data: string };
  window: MainEnd;
  log(level: LogLevel, message: string): void;
  /** The bases kept for each project, which the app keeps for every plugin: read for a repository's root, and kept or cleared for it or one of its branches. */
  bases: {
    kept(repoRoot: string): Promise<DiffBases>;
    keep(repoRoot: string, branch: string | null, ref: string | null): Promise<void>;
  };
}

/** What one end of a plugin offers the other by name: each call its main code answers, or each event it sends, as a function of what it is handed. */
export type Named<C> = { [K in keyof C]: (...args: never[]) => unknown };

/** Call the main code `main` answers by the name of one of the calls `C` declares, what it is handed and what it answers typed by that declaration. */
export function callsTo<C extends Named<C>>(main: () => { call(method: string, ...args: unknown[]): Promise<unknown> }): <K extends keyof C & string>(method: K, ...args: Parameters<C[K]>) => Promise<Awaited<ReturnType<C[K]>>> {
  return (method, ...args) => main().call(method, ...args) as Promise<Awaited<ReturnType<C[typeof method]>>>;
}

/** Hear an event the main code `main` sends by the name of one of the events `E` declares, what it carries typed by that declaration. */
export function eventsFrom<E extends Named<E>>(main: () => { on(event: string, fn: (...args: unknown[]) => void): () => void }): <K extends keyof E & string>(event: K, fn: (...args: Parameters<E[K]>) => void) => () => void {
  return (event, fn) => main().on(event, (...args) => fn(...(args as Parameters<E[typeof event]>)));
}

/** Answer each of `calls`' own properties over `window`, the main code's end, by its name; typed by the plugin's declaration of its calls, each is checked against it. */
export function answerAll<C extends Named<C>>(window: MainEnd, calls: C): void {
  for (const [method, call] of Object.entries(calls) as [string, (...args: unknown[]) => unknown][]) window.handle(method, call);
}

/** Send the window code an event over `window`, the main code's end, by the name of one of the events `E` declares, what it carries typed by that declaration. */
export function eventsTo<E extends Named<E>>(window: MainEnd): <K extends keyof E & string>(event: K, ...args: Parameters<E[K]>) => void {
  return (event, ...args) => window.send(event, ...args);
}
