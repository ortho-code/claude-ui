import { describe, expect, it } from 'vitest';
import { AGAIN_MS } from '../../../../../src/shared/plugins/again';
import { forgetCounts, guarded, mainRefused, mainRuns, mainStopped, tellGuard } from '../../../../../src/renderer/panels/plugins/guard';

describe('the guard', () => {
  const heard = (): { said: string[]; off: string[]; back: string[] } => {
    const told = { said: [] as string[], off: [] as string[], back: [] as string[] };
    tellGuard({ log: () => undefined, problem: (_plugin, text) => told.said.push(text), switchOff: (plugin) => told.off.push(plugin), takeBack: (_plugin, text) => told.back.push(text) });
    return told;
  };
  const boom = (): never => {
    throw new Error('boom');
  };

  it('answers a throw with undefined, said with the plugin and where, and switches the plugin off on a second from there within a minute', () => {
    const told = heard();
    expect(guarded('acme/once', 'activate', boom, 1_000)).toBeUndefined();
    expect(told).toEqual({ said: ['acme/once threw in activate: boom'], off: [], back: [] });
    guarded('acme/once', 'activate', boom, 1_000 + AGAIN_MS);
    expect(told.off).toEqual(['acme/once']);
  });

  it('does not switch a plugin off for a second throw from another place, or one more than a minute later', () => {
    const told = heard();
    guarded('acme/twice', 'activate', boom, 1_000);
    guarded('acme/twice', 'opening a file', boom, 2_000);
    guarded('acme/twice', 'activate', boom, 2_001 + AGAIN_MS);
    expect(told.off).toEqual([]);
    expect(guarded('acme/twice', 'activate', () => 'answered')).toBe('answered');
  });

  it('counts neither a throw nor a stop from before a plugin started afresh, and still counts another plugin’s', () => {
    const told = heard();
    for (const name of ['acme/fresh', 'acme/fresher']) {
      guarded(name, 'activate', boom, 1_000);
      expect(mainStopped(name, 'it crashed', 1_000)).toBe(false);
    }
    forgetCounts('acme/fresh');
    guarded('acme/fresh', 'activate', boom, 2_000);
    expect(mainStopped('acme/fresh', 'it crashed', 2_000)).toBe(false);
    expect(told.off).toEqual([]);
    guarded('acme/fresher', 'activate', boom, 2_000);
    expect(mainStopped('acme/fresher', 'it crashed', 2_000)).toBe(true);
    expect(told.off).toEqual(['acme/fresher']);
  });

  it('says main code that main would not run once, as no stop, and takes it back once it runs', () => {
    const told = heard();
    mainRefused('acme/refused', 'the host is stopped');
    mainRefused('acme/refused', 'the host is stopped');
    expect(told.said).toEqual(["acme/refused's main code does not run: the host is stopped."]);
    mainRuns('acme/refused');
    mainRuns('acme/refused');
    expect(told.back).toEqual(["acme/refused's main code does not run: the host is stopped."]);
    expect(mainStopped('acme/refused', 'it crashed')).toBe(false);
  });

  it('says a promise the plugin’s code answers that rejects as a throw', async () => {
    const told = heard();
    const answer = guarded('acme/later', 'a sessions watch', () => Promise.reject(new Error('later')));
    await answer?.catch(() => undefined);
    await Promise.resolve();
    expect(told.said).toEqual(['acme/later threw in a sessions watch: later']);
  });
});
