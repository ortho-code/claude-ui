import type { DiffBases } from '@claude-ui/plugin-kit';
/**
 * HOW A PLUGIN'S WINDOW CODE TALKS TO ITS MAIN-SIDE CODE: calls answered by name, and events sent the other way, over one port each end holds.
 * The same on every carrier, an Electron port, a worker's port, or a channel in the page, since each end is handed a `Line` over its own.
 */

/** What goes over the port, either way. */
export type MainMessage =
  | { type: 'call'; id: number; method: string; args: unknown[] }
  | { type: 'answer'; id: number; value?: unknown; error?: string }
  | { type: 'event'; name: string; args: unknown[] }
  /** From the main side, once it answers calls: its `activate` returned. */
  | { type: 'ready' }
  /** From the host: the plugin's main code ended, crashed or stopped for answering nothing while a call waited, and every call waiting is lost; `refused` where main gave a port to nothing, so no main code ran to end. */
  | { type: 'ended'; reason: string; refused?: true };

/** What a worker sends the host beside the window's messages: a line for the app's log, said with the plugin. */
export interface WorkerLog {
  type: 'log';
  level: 'info' | 'warn' | 'error';
  message: string;
}

/** From the host to a worker while a call waits, which its thread answers with a pong as long as it runs, however long the call itself takes. */
export interface HostPing {
  type: 'ping';
}
export interface WorkerPong {
  type: 'pong';
}

/** One end of the port as the protocol uses it. */
export interface Line {
  send(message: MainMessage): void;
  listen(heard: (message: MainMessage) => void): void;
}

/** The main-side end: answer the window's calls by the handlers registered by name, and send it events. */
export interface MainEnd {
  handle(method: string, fn: (...args: unknown[]) => unknown): void;
  send(event: string, ...args: unknown[]): void;
}

/** What a plugin's main code may ask of the app, which keeps it for every plugin, by method: what each is handed and answers. */
export interface AppAsks {
  /** The bases kept for the project whose repository's root is `repoRoot`. */
  'bases.kept': (repoRoot: string) => DiffBases;
  /** Keep `ref` as the base of the project at `repoRoot`, or of its branch `branch` where that is not null; `ref` null clears it. */
  'bases.keep': (repoRoot: string, branch: string | null, ref: string | null) => void;
}

/** A plugin's main code asking the app, sent from its worker through the host to main, and its answer back, `error` the message of what main threw. */
export interface AppAsk {
  type: 'app';
  id: number;
  method: keyof AppAsks;
  args: unknown[];
}
export interface AppReply {
  type: 'app-answer';
  id: number;
  value?: unknown;
  error?: string;
}

/** Ask the app over `line`, each ask answered by the reply with its id. */
export function appAsker(line: { send(ask: AppAsk): void; listen(heard: (message: unknown) => void): void }): <M extends keyof AppAsks>(method: M, ...args: Parameters<AppAsks[M]>) => Promise<ReturnType<AppAsks[M]>> {
  let next = 1;
  const waiting = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>();
  line.listen((message) => {
    const reply = message as Partial<AppReply>;
    if (reply.type !== 'app-answer' || reply.id === undefined) return;
    const asked = waiting.get(reply.id);
    waiting.delete(reply.id);
    if (reply.error === undefined) asked?.resolve(reply.value);
    else asked?.reject(new Error(reply.error));
  });
  return (method, ...args) => {
    const id = next++;
    return new Promise((resolve, reject) => {
      waiting.set(id, { resolve: resolve as (value: unknown) => void, reject });
      line.send({ type: 'app', id, method, args });
    });
  };
}

/** What a plugin's main code is handed as `activate(host)`: its name and its data folder, its end of the window's port, and the app's log, where a line is said with the plugin. */
export interface HostApi {
  readonly plugin: { name: string; data: string };
  window: MainEnd;
  log(level: WorkerLog['level'], message: string): void;
  /** The bases kept for each project, which the app keeps for every plugin: read for a repository's root, and kept or cleared for it or one of its branches. */
  bases: {
    kept(repoRoot: string): Promise<DiffBases>;
    keep(repoRoot: string, branch: string | null, ref: string | null): Promise<void>;
  };
}

/** The main-side end over `line`, listening once `ready` settles, and saying so, so calls wait until what answers them is registered: a call with no handler, and one whose handler throws or rejects, is answered with the error. */
export function mainEnd(line: Line, ready: Promise<unknown> = Promise.resolve()): MainEnd {
  const handlers = new Map<string, (...args: unknown[]) => unknown>();
  void ready.then(() => line.listen((message) => {
    if (message.type !== 'call') return;
    const handler = handlers.get(message.method);
    const answer = (value: unknown): void => line.send({ type: 'answer', id: message.id, value });
    const fail = (error: unknown): void => line.send({ type: 'answer', id: message.id, error: error instanceof Error ? error.message : String(error) });
    if (!handler) {
      fail(`nothing handles ${message.method}`);
      return;
    }
    try {
      Promise.resolve(handler(...message.args)).then(answer, fail);
    } catch (error) {
      fail(error);
    }
  }));
  void ready.then(() => line.send({ type: 'ready' }));
  return {
    handle: (method, fn) => void handlers.set(method, fn),
    send: (event, ...args) => line.send({ type: 'event', name: event, args }),
  };
}

/** The window's end: calls answered by the main side, events heard from it, `ready` once the main side answers calls, and `ended` when it is gone, which fails every call waiting. */
export interface WindowEnd {
  call(method: string, ...args: unknown[]): Promise<unknown>;
  on(event: string, fn: (...args: unknown[]) => void): () => void;
  onReady(fn: () => void): void;
  onEnded(fn: (reason: string, refused: boolean) => void): void;
}

/** The window's end over `line`. */
export function windowEnd(line: Line): WindowEnd {
  let next = 1;
  const waiting = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>();
  const listeners = new Map<string, Set<(...args: unknown[]) => void>>();
  const ended = new Set<(reason: string, refused: boolean) => void>();
  const readied = new Set<() => void>();
  let over: string | null = null;
  line.listen((message) => {
    if (message.type === 'ready') {
      for (const fn of readied) fn();
    } else if (message.type === 'answer') {
      const call = waiting.get(message.id);
      waiting.delete(message.id);
      if (message.error !== undefined) call?.reject(new Error(message.error));
      else call?.resolve(message.value);
    } else if (message.type === 'event') {
      for (const fn of listeners.get(message.name) ?? []) fn(...message.args);
    } else if (message.type === 'ended') {
      over = message.reason;
      for (const call of waiting.values()) call.reject(new Error(message.reason));
      waiting.clear();
      for (const fn of ended) fn(message.reason, message.refused === true);
    }
  });
  return {
    call: (method, ...args) =>
      new Promise((resolve, reject) => {
        if (over !== null) {
          reject(new Error(over));
          return;
        }
        const id = next++;
        waiting.set(id, { resolve, reject });
        line.send({ type: 'call', id, method, args });
      }),
    on: (event, fn) => {
      const set = listeners.get(event) ?? new Set();
      set.add(fn);
      listeners.set(event, set);
      return () => set.delete(fn);
    },
    onReady: (fn) => void readied.add(fn),
    onEnded: (fn) => void ended.add(fn),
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
