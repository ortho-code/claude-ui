import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MainMessage, WorkerLog } from '../../../../src/shared/plugins/main-protocol';
import { relay, type RelayWorker } from '../../../../src/main/plugins/host-relay';

/** A worker that answers `echo` at once and never answers `hang`, and records whether it was ended. */
function fakeWorker(): RelayWorker & { ended: boolean; exit(reason: string): void; logs(line: WorkerLog): void } {
  let heard: (message: MainMessage | WorkerLog) => void = () => undefined;
  let exited: (reason: string) => void = () => undefined;
  const worker = {
    ended: false,
    send: (message: MainMessage) => {
      if (message.type === 'call' && message.method === 'echo') heard({ type: 'answer', id: message.id, value: message.args[0] });
    },
    listen: (fn: (message: MainMessage | WorkerLog) => void) => void (heard = fn),
    logs: (line: WorkerLog) => heard(line),
    onExit: (fn: (reason: string) => void) => void (exited = fn),
    terminate: () => void (worker.ended = true),
    exit: (reason: string) => exited(reason),
  };
  return worker;
}

/** The window's end of the port: what it was sent, and a way to call through it. */
function windowSide(): { sent: MainMessage[]; listen(fn: (message: MainMessage) => void): void; send(message: MainMessage): void; call(id: number, method: string): void } {
  let deliver: (message: MainMessage) => void = () => undefined;
  const sent: MainMessage[] = [];
  return { sent, send: (message) => void sent.push(message), listen: (fn) => void (deliver = fn), call: (id, method) => deliver({ type: 'call', id, method, args: [id] }) };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('relay', () => {
  it('starts the worker at once, so what it sends arrives before any call, and hands its answer back', () => {
    const window = windowSide();
    const workers: ReturnType<typeof fakeWorker>[] = [];
    relay(window, () => (workers.push(fakeWorker()), workers.at(-1)!));
    expect(workers).toHaveLength(1);
    window.call(1, 'echo');
    expect(window.sent).toEqual([{ type: 'answer', id: 1, value: 1 }]);
    expect(workers).toHaveLength(1);
  });

  it('hands a line the worker logs to the host, never to the window', () => {
    const window = windowSide();
    const worker = fakeWorker();
    const logged: WorkerLog[] = [];
    relay(window, () => worker, (line) => logged.push(line));
    worker.logs({ type: 'log', level: 'warn', message: 'git said no' });
    expect(logged).toEqual([{ type: 'log', level: 'warn', message: 'git said no' }]);
    expect(window.sent).toEqual([]);
  });

  it('ends a worker that leaves a call unanswered past the limit, says so, and starts a new one for the next call', () => {
    const window = windowSide();
    const workers: ReturnType<typeof fakeWorker>[] = [];
    relay(window, () => (workers.push(fakeWorker()), workers.at(-1)!), undefined, 1_000);
    window.call(1, 'hang');
    vi.advanceTimersByTime(999);
    expect(workers[0].ended).toBe(false);
    vi.advanceTimersByTime(1);
    expect(workers[0].ended).toBe(true);
    expect(window.sent).toEqual([{ type: 'ended', reason: 'its main code left hang unanswered for 1 seconds, so it was stopped' }]);
    window.call(2, 'echo');
    expect(workers).toHaveLength(2);
    expect(window.sent.at(-1)).toEqual({ type: 'answer', id: 2, value: 2 });
  });

  it('tells the window when the worker stops on its own, and ends it when the window lets go', () => {
    const window = windowSide();
    const workers: ReturnType<typeof fakeWorker>[] = [];
    const relayed = relay(window, () => (workers.push(fakeWorker()), workers.at(-1)!));
    window.call(1, 'echo');
    workers[0].exit('activate threw');
    expect(window.sent.at(-1)).toEqual({ type: 'ended', reason: 'its main code stopped: activate threw' });
    window.call(2, 'echo');
    relayed.stop();
    expect(workers[1].ended).toBe(true);
  });
});
