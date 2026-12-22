import { describe, it, expect } from 'vitest';
import type { NeedsYou } from '../../../../src/shared/types';
import { asksForYou, nudgeOf, rollUp, rollUpWords, sessionPart, strongestNudge } from '../../../../src/renderer/status/rollup';
import { isNeeds, shownState } from '../../../../src/renderer/status/shown';
import { APP_ORDER, session, strengthOf, wasRunning } from '../fixtures';
import { TICKET, TICKETS } from '../../../tickets';

/** The tickets fixture's types the order ranks, by their full names: done under Finish up, blocked under Back to work. */
const DONE = `${TICKETS}/ticket.done`;
const BLOCKED = `${TICKETS}/ticket.blocked`;

describe('nudgeOf', () => {
  it('counts a live status, muted once read, and nothing for a session with none', () => {
    const table: [string | undefined, unread: string | null, read: string | null][] = [
      ['waiting', 'waiting', null],
      [`needs:${DONE}`, `needs:${DONE}`, null],
      ['ready', 'ready', null],
      // Busy cannot be read (toggleAck), so the mark is never there to mute it.
      ['busy', 'busy', 'busy'],
      // Work still running is working, whatever the turn did: nothing to read, and no "finished" for a roll-up to carry.
      ['background', 'busy', 'busy'],
      ['closed', null, null],
      [undefined, null, null],
    ];
    for (const [status, unread, read] of table) {
      expect(nudgeOf(status, false), `${status} unread`).toBe(unread);
      expect(nudgeOf(status, true), `${status} read`).toBe(read);
    }
  });
});

describe('the default strength order', () => {
  // Today's rules before the order was yours, kept here as what the default must answer exactly (decided 2026-11-06), with a muted mark giving way to any status but closed (decided 2026-11-11).
  const dotBefore = (status: string | undefined, marked: boolean): string | undefined => (status === 'busy' || status === 'background' || status === 'waiting' ? status : marked ? 'needs' : status);
  const partBefore = (status: string | undefined, marked: boolean, muted: boolean, acked: boolean): string | null => {
    const shown = muted && status !== undefined && status !== 'closed' ? status : dotBefore(status, marked);
    const read = acked || (muted && shown === 'needs');
    if (shown === 'waiting' || shown === 'needs' || shown === 'ready') return read ? null : shown;
    return shown === 'busy' || shown === 'background' ? 'busy' : null;
  };
  const rollUpBefore = (parts: (string | null)[]): string | null => ['waiting', 'needs', 'ready', 'busy'].find((nudge) => parts.includes(nudge)) ?? null;
  const asBefore = (state: string | null | undefined): string | null | undefined => (isNeeds(state) ? 'needs' : state);

  const statuses = ['waiting', 'busy', 'background', 'ready', 'closed', undefined, 'compacting'];
  const reasonSets: NeedsYou[][] = [
    [],
    [wasRunning],
    [{ type: DONE, at: 3, link: { kind: TICKET, key: 'T-1' } }],
    [
      { type: BLOCKED, at: 2, link: { kind: TICKET, key: 'T-1' } },
      { type: 'acme/later/nudge', at: 4 },
    ],
  ];
  const sessions = statuses.flatMap((status) => reasonSets.flatMap((reasons) => [false, true].flatMap((muted) => [false, true].map((acked) => ({ status, reasons, muted, acked })))));

  it("answers every session's dot as the rule before it did", () => {
    for (const { status, reasons } of sessions) expect(asBefore(shownState(status, reasons, APP_ORDER)), `${status} with ${reasons.length} reasons`).toBe(dotBefore(status, reasons.length > 0));
  });

  it('rolls every pair of sessions up as the rule before it did', () => {
    const parts = sessions.map(({ status, reasons, muted, acked }) => ({ now: sessionPart(status, reasons, muted, acked, APP_ORDER), before: partBefore(status, reasons.length > 0, muted, acked) }));
    for (const part of parts) expect(asBefore(part.now)).toBe(part.before);
    for (const a of parts) for (const b of parts) expect(asBefore(strongestNudge([a.now, b.now], APP_ORDER))).toBe(rollUpBefore([a.before, b.before]));
  });
});

describe('strongestNudge', () => {
  it('ranks waiting over needs over ready over busy', () => {
    expect(strongestNudge(['busy', 'ready', `needs:${DONE}`, 'waiting'], APP_ORDER)).toBe('waiting');
    expect(strongestNudge(['busy', 'ready', `needs:${DONE}`], APP_ORDER)).toBe(`needs:${DONE}`);
    expect(strongestNudge(['busy', 'ready'], APP_ORDER)).toBe('ready');
    expect(strongestNudge([null], APP_ORDER)).toBeNull();
  });

  it('ranks the categories in the order, and what asks for you over what works whatever the order says of them', () => {
    expect(strongestNudge([`needs:${DONE}`, `needs:${BLOCKED}`], APP_ORDER)).toBe(`needs:${BLOCKED}`);
    expect(strongestNudge([`needs:${DONE}`, `needs:${BLOCKED}`], strengthOf(['waiting', 'finish-up', 'busy', 'background', 'needs-you', 'ready', 'closed']))).toBe(`needs:${DONE}`);
    expect(strongestNudge(['busy', `needs:${DONE}`], strengthOf(['busy', 'waiting', 'background', 'needs-you', 'ready', 'closed']))).toBe(`needs:${DONE}`);
    expect(strongestNudge([`needs:${DONE}`, 'ready'], strengthOf(['waiting', 'busy', 'background', 'ready', 'needs-you', 'closed']))).toBe('ready');
  });
});

describe('asksForYou', () => {
  it('is a turn that ended, waiting for you or finished, and nothing at work or with nothing to say', () => {
    expect(asksForYou('waiting')).toBe(true);
    expect(asksForYou('needs:acme/later/nudge')).toBe(true);
    expect(asksForYou('ready')).toBe(true);
    expect(asksForYou('busy')).toBe(false);
    expect(asksForYou(null)).toBe(false);
  });
});

describe('rollUpWords', () => {
  it('names what asks for you, else what works, else nothing, outside the project on show or in what it rolls up', () => {
    expect(rollUpWords({ asking: 3, working: 2, badge: 'waiting' }, 'elsewhere')).toBe('3 sessions in other projects need you');
    expect(rollUpWords({ asking: 1, working: 0, badge: 'ready' }, 'here')).toBe('1 session needs you');
    expect(rollUpWords({ asking: 0, working: 2, badge: 'busy' }, 'elsewhere')).toBe('2 sessions in other projects are working');
    expect(rollUpWords({ asking: 0, working: 1, badge: 'busy' }, 'here')).toBe('1 session is working');
    expect(rollUpWords({ asking: 0, working: 0, badge: null }, 'here')).toBeNull();
  });
});

describe('sessionPart', () => {
  it('rolls a muted needs-you mark up as read, as its dot shows it, and claude working, asking or at its prompt over it as itself', () => {
    expect(sessionPart('ready', [wasRunning], false, false, APP_ORDER)).toBe('needs:app.was-running');
    expect(sessionPart('ready', [wasRunning], true, false, APP_ORDER)).toBe('ready');
    expect(sessionPart('ready', [wasRunning], true, true, APP_ORDER)).toBeNull();
    expect(sessionPart('closed', [wasRunning], true, false, APP_ORDER)).toBeNull();
    expect(sessionPart(undefined, [wasRunning], true, false, APP_ORDER)).toBeNull();
    expect(sessionPart('waiting', [wasRunning], true, false, APP_ORDER)).toBe('waiting');
    expect(sessionPart('busy', [wasRunning], true, false, APP_ORDER)).toBe('busy');
    expect(sessionPart('ready', [], false, false, APP_ORDER)).toBe('ready');
  });
});

describe('rollUp', () => {
  it('follows each thing a session rolls up from, rolled up again and again', () => {
    const one = session({ id: 'one' });
    // The same lists each time, as a store's slice keeps them while nothing in them moves, so only the input that changes can tell.
    const none: NeedsYou[] = [];
    const marked: NeedsYou[] = [wasRunning];
    const badge = (status: string, acked: string[] = [], reasons: NeedsYou[] = none, muted: string[] = []): string | null =>
      rollUp([one], new Map([['one', status]]), new Set(acked), new Map([['one', reasons]]), new Set(muted), APP_ORDER).badge;
    expect(badge('busy')).toBe('busy');
    expect(badge('waiting')).toBe('waiting');
    expect(badge('waiting', ['one'])).toBeNull();
    // Each step from here moves one input only.
    expect(badge('ready', [], marked)).toBe('needs:app.was-running');
    expect(badge('ready', [], none)).toBe('ready');
    expect(badge('ready', [], marked)).toBe('needs:app.was-running');
    expect(badge('ready', [], marked, ['one'])).toBe('ready');
    expect(badge('ready', [], marked)).toBe('needs:app.was-running');
    expect(badge('ready', ['one'], marked)).toBeNull();
    expect(badge('busy', ['one'], marked)).toBe('busy');
  });
});
