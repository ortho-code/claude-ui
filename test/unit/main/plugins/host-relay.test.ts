import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appAsker, type AppAsk, type AppReply, type HostPing, type MainMessage, type WorkerLog, type WorkerPong } from '../../../../src/shared/plugins/main-protocol';
import { relay, type RelayWorker } from '../../../../src/main/plugins/host-relay';

/** A worker that answers `echo` at once and never answers `hang`, answers each ping unless `busy`, as a thread caught in a loop does not, and records whether it was ended and how often it was pinged. */
function fakeWorker(): RelayWorker & { ended: boolean; busy: boolean; pings: number; replies: AppReply[]; exit(reason: string): void; logs(line: WorkerLog): void; asks(ask: AppAsk): void } {
  let heard: (message: MainMessage | WorkerLog | AppAsk | WorkerPong) => void = () => undefined;
  let exited: (reason: string) => void = () => undefined;
  const worker = {
    ended: false,
    busy: false,
    pings: 0,
    replies: [] as AppReply[],
    send: (message: MainMessage | AppReply | HostPing) => {
      if (message.type === 'ping') {
        worker.pings++;
        if (!worker.busy) heard({ type: 'pong' });
      }
      if (message.type === 'app-answer') worker.replies.push(message);
      if (message.type === 'call' && message.method === 'echo') heard({ type: 'answer', id: message.id, value: message.args[0] });
    },
    listen: (fn: (message: MainMessage | WorkerLog | AppAsk | WorkerPong) => void) => void (heard = fn),
    logs: (line: WorkerLog) => heard(line),
    asks: (ask: AppAsk) => heard(ask),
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
    relay(window, () => worker, { onLog: (line) => logged.push(line) });
    worker.logs({ type: 'log', level: 'warn', message: 'git said no' });
    expect(logged).toEqual([{ type: 'log', level: 'warn', message: 'git said no' }]);
    expect(window.sent).toEqual([]);
  });

  it('hands what the worker asks the app to the host and its answer, or what was thrown, back to the worker, never to the window', async () => {
    const window = windowSide();
    const worker = fakeWorker();
    const asked: AppAsk[] = [];
    relay(window, () => worker, { ask: (ask) => (asked.push(ask), ask.id === 1 ? Promise.resolve({ project: 'main' }) : Promise.reject(new Error('no such repository'))) });
    worker.asks({ type: 'app', id: 1, method: 'bases.kept', args: ['/repo'] });
    worker.asks({ type: 'app', id: 2, method: 'bases.kept', args: ['/gone'] });
    await vi.runAllTimersAsync();
    expect(asked.map((ask) => ask.args)).toEqual([['/repo'], ['/gone']]);
    expect(worker.replies).toEqual([
      { type: 'app-answer', id: 1, value: { project: 'main' } },
      { type: 'app-answer', id: 2, error: 'no such repository' },
    ]);
    expect(window.sent).toEqual([]);
  });

  it('keeps a worker that answers its pings however long a call waits, as one waiting on git does', () => {
    const window = windowSide();
    const workers: ReturnType<typeof fakeWorker>[] = [];
    relay(window, () => (workers.push(fakeWorker()), workers.at(-1)!));
    window.call(1, 'hang');
    vi.advanceTimersByTime(60_000);
    expect(workers[0].pings).toBeGreaterThan(0);
    expect(workers[0].ended).toBe(false);
    expect(window.sent).toEqual([]);
  });

  it('ends a worker that answers no ping for the limit while a call waits, says so, and starts a new one for the next call', () => {
    const window = windowSide();
    const workers: ReturnType<typeof fakeWorker>[] = [];
    relay(window, () => (workers.push(fakeWorker()), workers.at(-1)!), { hungMs: 3_000 });
    workers[0].busy = true;
    window.call(1, 'hang');
    vi.advanceTimersByTime(2_999);
    expect(workers[0].ended).toBe(false);
    vi.advanceTimersByTime(1);
    expect(workers[0].ended).toBe(true);
    expect(window.sent).toEqual([{ type: 'ended', reason: 'its main code answered nothing for 3 seconds while hang waited, so it was stopped' }]);
    window.call(2, 'echo');
    expect(workers).toHaveLength(2);
    expect(window.sent.at(-1)).toEqual({ type: 'answer', id: 2, value: 2 });
  });

  it('stops pinging once no call waits, so a worker busy between calls is left alone', () => {
    const window = windowSide();
    const worker = fakeWorker();
    relay(window, () => worker);
    window.call(1, 'echo');
    const pinged = worker.pings;
    worker.busy = true;
    vi.advanceTimersByTime(60_000);
    expect(worker.pings).toBe(pinged);
    expect(worker.ended).toBe(false);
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

describe('appAsker', () => {
  it('answers each ask with the reply of its own id, whatever order the replies come in', async () => {
    const sent: AppAsk[] = [];
    let deliver: (message: unknown) => void = () => undefined;
    const ask = appAsker({ send: (message) => void sent.push(message), listen: (fn) => void (deliver = fn) });
    const first = ask('bases.kept', '/one');
    const second = ask('bases.keep', '/two', null, 'v1');
    deliver({ type: 'app-answer', id: sent[1].id, error: 'refused' });
    deliver({ type: 'app-answer', id: sent[0].id, value: { project: 'main' } });
    await expect(first).resolves.toEqual({ project: 'main' });
    await expect(second).rejects.toThrow('refused');
    expect(sent.map((each) => [each.method, each.args])).toEqual([
      ['bases.kept', ['/one']],
      ['bases.keep', ['/two', null, 'v1']],
    ]);
  });
});
