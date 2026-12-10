import { describe, expect, it } from 'vitest';
import { mainEnd, windowEnd, type Line, type MainMessage } from '../../../../src/shared/plugins/main-protocol';

/** Two ends of one channel, each message delivered on the next turn, and kept until its end has a listener, as a port keeps it. */
function channel(): [Line, Line, (message: MainMessage) => void] {
  const heard: [((message: MainMessage) => void)[], ((message: MainMessage) => void)[]] = [[], []];
  const kept: [MainMessage[], MainMessage[]] = [[], []];
  const deliver = (to: 0 | 1, message: MainMessage): void => {
    if (heard[to].length === 0) kept[to].push(message);
    else heard[to].forEach((fn) => fn(message));
  };
  const end = (mine: 0 | 1): Line => ({
    send: (message) => queueMicrotask(() => deliver(mine === 0 ? 1 : 0, message)),
    listen: (fn) => {
      heard[mine].push(fn);
      for (const message of kept[mine].splice(0)) fn(message);
    },
  });
  return [end(0), end(1), (message) => deliver(0, message)];
}

describe('the main-side protocol', () => {
  it('answers a call by the handler of its name, a rejection and a missing handler as errors', async () => {
    const [window, main] = channel();
    const calls = windowEnd(window);
    const host = mainEnd(main);
    host.handle('twice', (n) => (n as number) * 2);
    host.handle('refuse', () => Promise.reject(new Error('no')));
    expect(await calls.call('twice', 21)).toBe(42);
    await expect(calls.call('refuse')).rejects.toThrow('no');
    await expect(calls.call('missing')).rejects.toThrow('nothing handles missing');
  });

  it('holds calls until the main side is ready, so a call made before activate registered its handler is answered', async () => {
    const [window, main] = channel();
    const calls = windowEnd(window);
    let ready: () => void = () => undefined;
    const host = mainEnd(main, new Promise<void>((resolve) => (ready = resolve)));
    const answer = calls.call('late');
    host.handle('late', () => 'here');
    ready();
    expect(await answer).toBe('here');
  });

  it('hands the window the events the main side sends, and fails every waiting call when the main side ends', async () => {
    const [window, main, toWindow] = channel();
    const calls = windowEnd(window);
    const host = mainEnd(main);
    const events: unknown[][] = [];
    const reasons: string[] = [];
    calls.on('saved', (...args) => events.push(args));
    calls.onEnded((reason) => reasons.push(reason));
    host.send('saved', 'notes.txt', 3);
    const waiting = calls.call('never');
    toWindow({ type: 'ended', reason: 'stopped' });
    await expect(waiting).rejects.toThrow('stopped');
    await expect(calls.call('after')).rejects.toThrow('stopped');
    expect(events).toEqual([['notes.txt', 3]]);
    expect(reasons).toEqual(['stopped']);
  });
});
