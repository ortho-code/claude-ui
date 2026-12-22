import { describe, expect, it } from 'vitest';
import { checkHolds, holdAt, pluginHoldsOf } from '../../../../src/shared/plugins/holds';
import type { Said } from '../../../../src/shared/plugins/manifest-fields';
import { fartherHold, heldBack } from '../../../../src/shared/status/session-marks';

const reason = (at: number) => ({ type: 'app.was-running' as const, at, how: 'quit' as const });

describe('heldBack', () => {
  it('holds back a mark whose newest reason is at or before the moment, and not one with a reason after it', () => {
    expect(heldBack([reason(5), reason(10)], 10)).toBe(true);
    expect(heldBack([reason(5), reason(11)], 10)).toBe(false);
  });

  it('holds back every reason with true, and nothing without reasons or without a hold', () => {
    expect(heldBack([reason(99)], true)).toBe(true);
    expect(heldBack([], true)).toBe(false);
    expect(heldBack([reason(1)], undefined)).toBe(false);
  });
});

describe('fartherHold', () => {
  it('takes true over a moment, the later of two moments, and either where the other is missing', () => {
    expect(fartherHold(5, true)).toBe(true);
    expect(fartherHold(5, 9)).toBe(9);
    expect(fartherHold(undefined, 3)).toBe(3);
    expect(fartherHold(undefined, undefined)).toBeUndefined();
  });
});

describe('a plugin’s holds', () => {
  it('reads a moment or true at the pointer, and nothing from anything else', () => {
    expect(holdAt({ holds: 7 }, '/holds')).toBe(7);
    expect(holdAt({ holds: true }, '/holds')).toBe(true);
    expect(holdAt({ holds: 'soon' }, '/holds')).toBeUndefined();
    expect(holdAt({ other: 1 }, '/holds')).toBeUndefined();
  });

  it('holds each session by the farthest hold any plugin puts on it, and only the plugins that hold', () => {
    const parts = new Map([
      ['acme/a', new Map<string, unknown>([['s1', { h: 5 }], ['s2', { h: 1 }]])],
      ['acme/b', new Map<string, unknown>([['s1', { at: 9 }], ['s3', { at: true }]])],
      ['acme/c', new Map<string, unknown>([['s4', { h: true }]])],
    ]);
    expect(pluginHoldsOf(parts, [{ plugin: 'acme/a', from: '/h' }, { plugin: 'acme/b', from: '/at' }])).toEqual(
      new Map<string, unknown>([['s1', 9], ['s2', 1], ['s3', true]]),
    );
  });

  it('checks the manifest’s holds: a pointer, and window code to keep the part', () => {
    const said = (): Said => ({ problems: [], notes: [] });
    const sound = said();
    expect(checkHolds('/holds', true, sound)).toBe('/holds');
    expect(sound.problems).toEqual([]);
    const wrong = said();
    expect(checkHolds('holds', false, wrong)).toBeNull();
    expect(wrong.problems).toEqual(['holds needs window: only window code keeps the part beside each session it reads.', 'holds "holds" is not a JSON Pointer into the session\'s part, such as "/holds", or "" for the whole part.']);
  });
});
