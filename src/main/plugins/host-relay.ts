import type { AppAsk, AppReply, Line, MainMessage, WorkerLog } from '../../shared/plugins/main-protocol';

/**
 * ONE PLUGIN'S MAIN-SIDE CODE IN THE HOST: the window's port relayed to the plugin's worker and back, since an Electron port cannot be handed to a worker thread.
 * A call the worker leaves unanswered for `CALL_LIMIT_MS` ends the worker: the window hears `ended`, which fails every call waiting, and the next call starts the worker afresh.
 */

/** How long a call into a plugin's main code may go unanswered before its worker is ended: a read of the diff of a 300,000-line file with half its lines changed took about a second and a half, the port's carrying of it not measured; a git command may take as long itself (`GIT_TIMEOUT_MS`), and one that does ends the worker rather than failing as git's. */
export const CALL_LIMIT_MS = 10_000;

/** A worker as the relay uses it: messages either way, ending it, and hearing it end on its own, with why. */
export interface RelayWorker {
  send(message: MainMessage | AppReply): void;
  listen(heard: (message: MainMessage | WorkerLog | AppAsk) => void): void;
  onExit(heard: (reason: string) => void): void;
  terminate(): void;
}

/** What the relay hands on that is not the window's: a line the worker logs, and what it asks the app, answered with the value or the message of what was thrown. */
export interface RelayAround {
  onLog?: (line: WorkerLog) => void;
  ask?: (ask: AppAsk) => Promise<unknown>;
  limitMs?: number;
}

/** Relay `window`, the window's end of the plugin's port, to a worker `start` makes, started at once and again on the next call after one ended, a line it logs and what it asks the app handed on as `around` says; `stop` ends the worker, as the window lets go of the port. */
export function relay(window: Line, start: () => RelayWorker, around: RelayAround = {}): { stop(): void } {
  const { onLog = () => undefined, ask = () => Promise.reject(new Error('nothing answers what a plugin asks the app')), limitMs = CALL_LIMIT_MS } = around;
  let worker: RelayWorker | null = null;
  const waiting = new Map<number, ReturnType<typeof setTimeout>>();
  const end = (reason: string): void => {
    for (const timer of waiting.values()) clearTimeout(timer);
    waiting.clear();
    window.send({ type: 'ended', reason });
  };
  const running = (): RelayWorker => {
    if (worker) return worker;
    const made = start();
    worker = made;
    made.listen((message) => {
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
        clearTimeout(waiting.get(message.id));
        waiting.delete(message.id);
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
    waiting.set(
      message.id,
      setTimeout(() => {
        if (worker !== target) return;
        worker = null;
        target.terminate();
        end(`its main code left ${message.method} unanswered for ${limitMs / 1000} seconds, so it was stopped`);
      }, limitMs),
    );
    target.send(message);
  });
  // At once, so code that only listens hears what the main code sends.
  running();
  return {
    stop: () => {
      for (const timer of waiting.values()) clearTimeout(timer);
      waiting.clear();
      const was = worker;
      worker = null;
      was?.terminate();
    },
  };
}
