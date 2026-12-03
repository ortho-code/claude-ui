import { describe, it, expect } from 'vitest';
import { readControl } from '../../../../src/shared/helpers/control-file';

describe('readControl', () => {
  const bounds = { atLeast: 10_000, atMost: 24 * 3_600_000 };
  const read = (text: string | undefined): ReturnType<typeof readControl> => readControl(text, bounds);

  it('says nothing for a run that wrote nothing, or only blank lines', () => {
    expect(read(undefined)).toEqual({ next: null, notes: [] });
    expect(read('\n  \r\n')).toEqual({ next: null, notes: [] });
  });

  it('reads next as a duration or off, the last line of it winning, with spaces and a CRLF around it', () => {
    expect(read('next=5m\n')).toEqual({ next: 300_000, notes: [] });
    expect(read('next=1h\nnext=30s\n')).toEqual({ next: 30_000, notes: [] });
    expect(read(' next = off \r\n')).toEqual({ next: 'off', notes: [] });
  });

  it('raises a next shorter than the bounds allow to their shortest, and says so', () => {
    expect(read('next=3s')).toEqual({
      next: 10_000,
      notes: ['CLAUDE_UI_CONTROL: next 3s is shorter than the 10s it can be at the least, so the next run is in 10s.'],
    });
  });

  it('lowers a next longer than the bounds allow to their longest, and says so', () => {
    expect(read('next=24h')).toEqual({ next: 24 * 3_600_000, notes: [] });
    expect(read('next=25h')).toEqual({
      next: 24 * 3_600_000,
      notes: ['CLAUDE_UI_CONTROL: next 25h is longer than the 24h it can be at the most, so the next run is in 24h.'],
    });
  });

  it('holds next to the bounds it is given', () => {
    expect(readControl('next=30s', { atLeast: 60_000, atMost: 3_600_000 })).toEqual({
      next: 60_000,
      notes: ['CLAUDE_UI_CONTROL: next 30s is shorter than the 1m it can be at the least, so the next run is in 1m.'],
    });
  });

  it('names a next it cannot read, a name it does not know and a line that is not name=value, once each, and acts on none', () => {
    expect(read('next=soon\nlater=1m\nlater=2m\njust words\n=1m\n')).toEqual({
      next: null,
      notes: [
        'CLAUDE_UI_CONTROL: later is not a name this build reads; it is ignored.',
        'CLAUDE_UI_CONTROL: "just words" is not name=value.',
        'CLAUDE_UI_CONTROL: "=1m" is not name=value.',
        'CLAUDE_UI_CONTROL: next "soon" is not a duration like 30s, 5m or 1h, nor off; it is ignored.',
      ],
    });
  });

  it('quotes no more than the start of a long line', () => {
    const [note] = read('x'.repeat(500)).notes;
    expect(note).toBe(`CLAUDE_UI_CONTROL: "${'x'.repeat(59)}…" is not name=value.`);
  });
});
