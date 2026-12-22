import { describe, expect, it } from 'vitest';
import { pinsOf, toggled } from '../main/pins';

const pin = { kind: 'request' as const, session: 's1', text: 'why does the sniff not fire?', time: '2026-09-29T10:00:00Z' };

describe('a pin toggled', () => {
  it('pins a request by its uuid with what a list shows of it and when, and unpins it', () => {
    const pinned = toggled({}, 'u1', pin, 7);
    expect(pinned).toEqual({ u1: { ...pin, pinnedAt: 7 } });
    expect(toggled(pinned, 'u1', pin, 8)).toEqual({});
  });

  it("pins one of claude's messages as a reply", () => {
    expect(toggled({}, 'a1:0', { ...pin, kind: 'reply', text: 'Found it.' }, 7)['a1:0']).toMatchObject({ kind: 'reply', text: 'Found it.' });
  });

  it('keeps only the opening of a long text', () => {
    expect(toggled({}, 'u1', { ...pin, text: 'x'.repeat(1000) }, 7).u1.text).toHaveLength(300);
  });

  it('refuses a pin that arrives malformed', () => {
    expect(toggled({}, 'u1', { ...pin, text: 42 } as never, 7)).toEqual({});
    expect(toggled({}, 'u1', { ...pin, kind: 'other' } as never, 7)).toEqual({});
    expect(toggled({}, '', pin, 7)).toEqual({});
  });
});

describe('the pins as kept', () => {
  it('drop a pin missing its session or text, and keep the rest, one without a kind or a time pinned as a request pinned at 0', () => {
    expect(pinsOf({ good: { ...pin, pinnedAt: 5 }, noText: { session: 's1', time: 't' }, broken: 'yes', old: { session: pin.session, text: pin.text, time: pin.time } })).toEqual({ good: { ...pin, pinnedAt: 5 }, old: { ...pin, pinnedAt: 0 } });
  });

  it('read as none where the file holds no object', () => {
    expect(pinsOf(undefined)).toEqual({});
    expect(pinsOf([])).toEqual({});
  });
});
