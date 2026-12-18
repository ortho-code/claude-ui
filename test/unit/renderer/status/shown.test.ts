import { describe, it, expect } from 'vitest';
import type { NeedsYou } from '../../../../src/shared/types';
import { DEFAULT_RANKING, shownState } from '../../../../src/renderer/status/shown';
import { APP_ORDER, strengthOf, wasRunning } from '../fixtures';
import { TICKET, TICKETS } from '../../../tickets';

describe('shownState', () => {
  // The order decided 2026-10-28: claude working or asking shows over the mark, and the mark over a turn that finished or no status at all.
  it('shows the needs-you mark over ready, closed and no status, and busy, background and waiting over it', () => {
    for (const status of ['ready', 'closed', undefined]) expect(shownState(status, [wasRunning], APP_ORDER), `${status} marked`).toBe('needs:app.was-running');
    for (const status of ['busy', 'background', 'waiting']) expect(shownState(status, [wasRunning], APP_ORDER), `${status} marked`).toBe(status);
    for (const status of ['ready', 'busy', undefined]) expect(shownState(status, [], APP_ORDER), `${status} unmarked`).toBe(status);
  });

  it("shows the strongest category's newest reason, one look's changes in the order they were marked in", () => {
    const merged: NeedsYou = { type: `${TICKETS}/ticket.done`, at: 9, link: { kind: TICKET, key: 'T-1' } };
    const conflict: NeedsYou = { type: `${TICKETS}/ticket.blocked`, at: 2, link: { kind: TICKET, key: 'T-2' } };
    const checks: NeedsYou = { type: `${TICKETS}/ticket.failing`, at: 5, link: { kind: TICKET, key: 'T-3' } };
    expect(shownState(undefined, [merged, conflict], APP_ORDER)).toBe(`needs:${TICKETS}/ticket.blocked`);
    expect(shownState(undefined, [conflict, checks], APP_ORDER)).toBe(`needs:${TICKETS}/ticket.failing`);
    const sameLook: NeedsYou = { ...conflict, at: 5, link: { kind: TICKET, key: 'T-3' } };
    expect(shownState(undefined, [checks, sameLook], APP_ORDER)).toBe(`needs:${TICKETS}/ticket.failing`);
    expect(shownState(undefined, [sameLook, checks], APP_ORDER)).toBe(`needs:${TICKETS}/ticket.blocked`);
  });

  it('follows an order of your own: a category over busy, or ready over the categories', () => {
    expect(shownState('busy', [wasRunning], strengthOf(['waiting', 'reminders', 'busy', 'background', 'needs-you', 'ready', 'closed']))).toBe('needs:app.was-running');
    expect(shownState('ready', [wasRunning], strengthOf(['waiting', 'busy', 'background', 'ready', 'needs-you', 'closed']))).toBe('ready');
  });

  it('shows a status the order does not know as itself, and under any reason', () => {
    expect(shownState('compacting', [], APP_ORDER)).toBe('compacting');
    expect(shownState('compacting', [wasRunning], APP_ORDER)).toBe('needs:app.was-running');
  });

  it('shows any status but closed over a reason its set-aside mark mutes, and the muted reason where there is none', () => {
    for (const status of ['ready', 'busy', 'waiting', 'compacting']) expect(shownState(status, [wasRunning], APP_ORDER, true), `${status} muted`).toBe(status);
    for (const status of ['closed', undefined]) expect(shownState(status, [wasRunning], APP_ORDER, true), `${status} muted`).toBe('needs:app.was-running');
  });

  it('places a reason of a category not known yet at needs-you, as before the categories are read', () => {
    expect(shownState('ready', [wasRunning], DEFAULT_RANKING)).toBe('needs:app.was-running');
    expect(shownState('busy', [wasRunning], DEFAULT_RANKING)).toBe('busy');
  });
});
