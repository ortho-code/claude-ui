import type { AppAsk, AppReply, HostPing, Line, MainMessage, WorkerLog, WorkerPong } from '../../shared/plugins/main-protocol';

/**
 * ONE PLUGIN'S MAIN-SIDE CODE IN THE HOST: the window's port relayed to the plugin's worker and back, since an Electron port cannot be handed to a worker thread.
 * While a call waits, the worker is pinged every `PING_MS`; one that answers no ping for `HUNG_MS` is caught in a loop and ended: the window hears `ended`, which fails every call waiting.
 * A call that only waits, as on git, keeps its worker however long it takes.
 */

/** How often a worker is pinged while a call waits. */
export const PING_MS = 1_000;

/** How long a worker may answer no ping before it is ended: its thread answers once it is free between two steps of its work, so this long without one is work holding the thread, as a loop that never yields does; reading the diff of a 300,000-line file with half its lines changed took about a second and a half on a busy machine, the port's carrying of its 66 MB not measured. */
export const HUNG_MS = 5_000;

/** A worker as the relay uses it: messages either way, ending it, and hearing it end on its own, with why. */
export interface RelayWorker {
  send(message: MainMessage | AppReply | HostPing): void;
  listen(heard: (message: MainMessage | WorkerLog | AppAsk | WorkerPong) => void): void;
  onExit(heard: (reason: string) => void): void;
  terminate(): void;
}

/** What the relay hands on that is not the window's: a line the worker logs, and what it asks the app, answered with the value or the message of what was thrown. */
export interface RelayAround {
  onLog?: (line: WorkerLog) => void;
  ask?: (ask: AppAsk) => Promise<unknown>;
  hungMs?: number;
}

/** Relay `window`, the window's end of the plugin's port, to a worker `start` makes, started at once and again on the next call after one ended, a line it logs and what it asks the app handed on as `around` says; `stop` ends the worker, as the window lets go of the port. */
export function relay(window: Line, start: () => RelayWorker, around: RelayAround = {}): { stop(): void } {
  const { onLog = () => undefined, ask = () => Promise.reject(new Error('nothing answers what a plugin asks the app')), hungMs = HUNG_MS } = around;
  let worker: RelayWorker | null = null;
  /** The calls waiting on the worker, by id, with their method's name. */
  const waiting = new Map<number, string>();
  const pings = pinger(hungMs);
  const end = (reason: string): void => {
    waiting.clear();
    pings.stop();
    window.send({ type: 'ended', reason });
  };
  const hung = (target: RelayWorker): void => {
    if (worker !== target) return;
    const method = waiting.values().next().value ?? '';
    worker = null;
    target.terminate();
    end(`its main code answered nothing for ${hungMs / 1000} seconds while ${method} waited, so it was stopped`);
  };
  const running = (): RelayWorker => {
    if (worker) return worker;
    const made = start();
    worker = made;
    made.listen((message) => {
      if (message.type === 'pong') {
        pings.answered();
        return;
      }
      if (message.type === 'log') {
        onLog(message);
        return;
      }
      if (message.type === 'app') {
        ask(message).then(
          (value) => made.send({ type: 'app-answer', id: message.id, value }),
          (error: unknown) => made.send({ type: 'app-answer', id: message.id, error: error instanceof Error ? error.message : String(error) }),
        );
        return;
      }
      if (message.type === 'answer') {
        waiting.delete(message.id);
        if (waiting.size === 0) pings.stop();
      }
      window.send(message);
    });
    made.onExit((reason) => {
      if (worker !== made) return;
      worker = null;
      end(`its main code stopped: ${reason}`);
    });
    return made;
  };
  window.listen((message) => {
    if (message.type !== 'call') return;
    const target = running();
    waiting.set(message.id, message.method);
    target.send(message);
    // Only while it waits: a worker can answer within the send.
    if (waiting.has(message.id)) pings.start(target, () => hung(target));
  });
  // At once, so code that only listens hears what the main code sends.
  running();
  return {
    stop: () => {
      waiting.clear();
      pings.stop();
      const was = worker;
      worker = null;
      was?.terminate();
    },
  };
}

/** Ping a worker every `PING_MS` from `start` until `stop`, calling its `hung` once it has answered no ping for `hungMs`; the first ping goes at `start`, so the silence is counted from it. */
function pinger(hungMs: number): { start(target: RelayWorker, hung: () => void): void; answered(): void; stop(): void } {
  let pinging: ReturnType<typeof setInterval> | undefined;
  /** How long the worker has answered no ping, counted in pings. */
  let silentFor = 0;
  const stop = (): void => {
    clearInterval(pinging);
    pinging = undefined;
    silentFor = 0;
  };
  return {
    start: (target, hung) => {
      if (pinging !== undefined) return;
      const ping = (): void => {
        if (silentFor * PING_MS >= hungMs) {
          stop();
          hung();
          return;
        }
        silentFor++;
        target.send({ type: 'ping' });
      };
      ping();
      pinging = setInterval(ping, PING_MS);
    },
    answered: () => void (silentFor = 0),
    stop,
  };
}
