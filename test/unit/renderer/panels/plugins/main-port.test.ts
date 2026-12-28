import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tellGuard } from '../../../../../src/renderer/panels/plugins/guard';
import { askRefusedAgain, mainOf } from '../../../../../src/renderer/panels/plugins/main-port';
import { releaseAll } from '../../../../../src/renderer/panels/plugins/registry';
import type { MainMessage } from '../../../../../src/shared/plugins/main-protocol';
import { PLUGIN_MAIN_MESSAGE, type PluginWindow } from '../../../../../src/shared/plugins/window';

/** A port as main hands one over, its other end played by the test. */
class Port {
  onmessage: ((event: { data: MainMessage }) => void) | null = null;
  closed = false;
  postMessage = (): void => undefined;
  close = (): void => void (this.closed = true);
  say = (message: MainMessage): void => this.onmessage?.({ data: message });
}

describe('a plugin’s port to its main code', () => {
  let asked: string[] = [];
  let said: string[] = [];
  let hear: Set<(event: unknown) => void>;
  let hostStops: (name: string, reason: string) => void = () => undefined;

  beforeEach(() => {
    [asked, said, hear] = [[], [], new Set()];
    vi.stubGlobal('window', {
      addEventListener: (_type: string, fn: (event: unknown) => void) => hear.add(fn),
      removeEventListener: (_type: string, fn: (event: unknown) => void) => hear.delete(fn),
      claudeUi: {
        openPluginMain: (name: string) => asked.push(name),
        // Asked for once for the whole run, so kept from one test to the next.
        onPluginMainStopped: (fn: typeof hostStops) => (hostStops = fn),
      },
    });
    tellGuard({ log: () => undefined, problem: (_plugin, text) => said.push(text), switchOff: () => undefined, takeBack: (_plugin, text) => (said = said.filter((each) => each !== text)) });
  });
  afterEach(() => {
    for (const name of asked) releaseAll(name);
    vi.unstubAllGlobals();
  });

  const mainFor = (name: string): ReturnType<typeof mainOf> => mainOf({ name, main: true } as PluginWindow, (_where, fn) => fn);
  const settled = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
  /** Hand over the port last asked for `name`. */
  const arrives = async (name: string): Promise<Port> => {
    const port = new Port();
    for (const fn of [...hear]) fn({ data: { [PLUGIN_MAIN_MESSAGE]: name }, ports: [port] });
    await settled();
    return port;
  };
  const refuse = async (name: string): Promise<void> => {
    (await arrives(name)).say({ type: 'ended', reason: 'the host is stopped', refused: true });
    await settled();
  };

  it('that arrives after the plugin was taken out is closed, and the plugin hears nothing of its host stopping', async () => {
    const answer = mainFor('acme/gone').call('words');
    answer.catch(() => undefined);
    await settled();
    expect(asked).toEqual(['acme/gone']);
    releaseAll('acme/gone');
    const port = await arrives('acme/gone');
    await expect(answer).rejects.toThrow('acme/gone is taken out');
    expect(port.closed).toBe(true);
    hostStops('acme/gone', 'the host stopped');
    expect(said).toEqual([]);
  });

  it('refused again after its main code started and stopped is said again', async () => {
    mainFor('acme/crash').on('counted', () => undefined);
    await settled();
    await refuse('acme/crash');
    askRefusedAgain();
    await settled();
    await arrives('acme/crash');
    hostStops('acme/crash', 'the host stopped');
    await settled();
    await refuse('acme/crash');
    expect(said.at(-1)).toBe("acme/crash's main code does not run: the host is stopped.");
  });

  it('refused to a plugin loaded again is said again', async () => {
    for (const times of [1, 2]) {
      mainFor('acme/again').on('counted', () => undefined);
      await settled();
      await refuse('acme/again');
      expect(said).toHaveLength(times);
      releaseAll('acme/again');
    }
  });

  it('refused before main told of the plugins again, but heard of after, is asked for once more', async () => {
    mainFor('acme/late').on('counted', () => undefined);
    await settled();
    askRefusedAgain();
    await refuse('acme/late');
    expect(asked).toEqual(['acme/late', 'acme/late']);
    await refuse('acme/late');
    expect(asked).toEqual(['acme/late', 'acme/late']);
  });
});
