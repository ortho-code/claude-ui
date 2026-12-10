import type { Line, MainMessage, WorkerLog } from '../../shared/plugins/main-protocol';

/**
 * ONE PLUGIN'S MAIN-SIDE CODE IN THE HOST: the window's port relayed to the plugin's worker and back, since an Electron port cannot be handed to a worker thread.
 * A call the worker leaves unanswered for `CALL_LIMIT_MS` ends the worker: the window hears `ended`, which fails every call waiting, and the next call starts the worker afresh.
 */

/** How long a call into a plugin's main code may go unanswered before its worker is ended; a guess until the Editor's slowest read is measured. */
export const CALL_LIMIT_MS = 10_000;

/** A worker as the relay uses it: messages either way, ending it, and hearing it end on its own, with why. */
export interface RelayWorker {
  send(message: MainMessage): void;
  listen(heard: (message: MainMessage | WorkerLog) => void): void;
  onExit(heard: (reason: string) => void): void;
  terminate(): void;
}

/** Relay `window`, the window's end of the plugin's port, to a worker `start` makes, started at once and again on the next call after one ended, a line it logs handed to `onLog`; `stop` ends the worker, as the window lets go of the port. */
export function relay(window: Line, start: () => RelayWorker, onLog: (line: WorkerLog) => void = () => undefined, limitMs = CALL_LIMIT_MS): { stop(): void } {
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
