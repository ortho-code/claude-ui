import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** One start of the plugins' host, stopped by hand. */
interface Started {
  stop: () => void;
}

const { handlers, started, logged } = vi.hoisted(() => ({ handlers: new Map<string, (...args: unknown[]) => void>(), started: [] as Started[], logged: [] as string[] }));

vi.mock('electron', () => ({
  ipcMain: { on: (channel: string, fn: (...args: unknown[]) => void) => handlers.set(channel, fn) },
  MessageChannelMain: class {
    port1 = { said: [] as unknown[] };
    port2 = { start: () => undefined, postMessage: (message: unknown) => this.port1.said.push(message) };
  },
  utilityProcess: {
    fork: () => {
      const child = {
        on: (event: string, fn: (code: number) => void) => {
          if (event === 'exit') started.push({ stop: () => fn(1) });
        },
        postMessage: () => undefined,
      };
      return child;
    },
  },
}));
vi.mock('node:fs', async (importOriginal) => ({ ...(await importOriginal<typeof import('node:fs')>()), mkdirSync: () => undefined }));
vi.mock('../../../../src/main/paths', () => ({ pluginDataDir: '/nowhere/plugin-data' }));
vi.mock('../../../../src/main/logs/log', () => ({ log: (_level: string, _area: string, line: string) => logged.push(line) }));
vi.mock('../../../../src/main/plugins/app-asks', () => ({ answerAsk: () => Promise.resolve() }));
vi.mock('../../../../src/main/plugins/in-force', () => ({ pluginsInForceNow: () => [{ name: 'acme/notepad', dir: '/nowhere/notepad', manifest: { main: { entry: 'main.mjs' } } }] }));

import { letHostStart, registerPluginHost } from '../../../../src/main/plugins/host';

const MINUTE = 60_000;

/** Ask for the notepad's main code as a window does; answers why there is none, null where the host runs it. */
function ask(): string | null {
  let said: unknown[] = [];
  const sender = { isDestroyed: () => false, send: () => undefined, postMessage: (_channel: string, _name: string, [port]: { said: unknown[] }[]) => (said = port.said) };
  handlers.get('plugins:main')!({ sender }, 'acme/notepad');
  return (said[0] as { reason: string } | undefined)?.reason ?? null;
}

/** Ask, which has the host running, and stop it. */
function runAndStop(): void {
  expect(ask()).toBeNull();
  started.at(-1)!.stop();
}

describe("the plugins' host after it stopped", () => {
  registerPluginHost();

  beforeEach(() => {
    vi.useFakeTimers();
    letHostStart();
    started.length = 0;
    logged.length = 0;
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts again on the next ask however often it stopped, where each stop came more than a minute after the last', () => {
    for (let stops = 0; stops < 4; stops++) {
      runAndStop();
      vi.advanceTimersByTime(MINUTE + 1);
    }
    expect(ask()).toBeNull();
    expect(started).toHaveLength(5);
    expect(logged.at(-1)).toBe("the plugins' host stopped (exit code 1)");
    started.at(-1)!.stop();
  });

  it('stays stopped after a second stop within a minute, however long ago that is, until a plugin starts afresh', () => {
    runAndStop();
    vi.advanceTimersByTime(MINUTE);
    runAndStop();
    expect(logged.at(-1)).toContain('a second time within a minute');
    vi.advanceTimersByTime(10 * MINUTE);
    expect(ask()).toContain('stopped twice within a minute');
    expect(started).toHaveLength(2);
    letHostStart();
    runAndStop();
    expect(started).toHaveLength(3);
  });

  it('counts no stop from before a plugin started afresh', () => {
    runAndStop();
    letHostStart();
    runAndStop();
    runAndStop();
    expect(ask()).toContain('stopped twice within a minute');
  });
});
