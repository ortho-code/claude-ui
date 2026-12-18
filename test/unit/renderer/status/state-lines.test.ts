import { beforeAll, describe, it, expect } from 'vitest';
import type { NeedsYou } from '../../../../src/shared/types';
import { TICKETS, ticketsNeedsYou } from '../../../tickets';
import { settingsView } from '../../../../src/shared/config/settings';
import { store } from '../../../../src/renderer/state/app';
import { needsYouLines, setAsideLabel, setAsideUntil, stateLines, statusLabel, type DotStates, type LinkWords } from '../../../../src/renderer/status/state-lines';
import { momentInLanguage } from '../../../../src/renderer/ui/locale';
import { APP_ORDER, strengthOf, wasRunning } from '../fixtures';

// The moments these lines name are written in the language of the settings, so one is set rather than the machine's being taken: Dutch, whose day and month names differ from the app's own English words.
beforeAll(() => store.set({ settings: settingsView({ name: 'settings.json', status: 'read', error: null, json: { locale: 'nl-NL' } }) }));

describe('statusLabel', () => {
  it('names each status as a state', () => {
    expect(statusLabel('busy')).toBe('Working');
    expect(statusLabel('ready')).toBe('At its prompt');
    expect(statusLabel('waiting')).toBe('Waiting for you');
    // Not "Stopped": the status arrives from SessionEnd, which fires whether the session was stopped, finished on its own, or had its tab closed — so naming the event would be wrong twice over.
    expect(statusLabel('closed')).toBe('Not running');
  });

  it('names a session on its way to a stop', () => {
    expect(statusLabel('stopping')).toBe('Stopping — waiting for claude to leave');
  });

  it('falls back to the raw value for a status it has never heard of', () => {
    // A new hook state should read oddly, not crash — but it SHOULD read oddly, which is the signal to name it here.
    expect(statusLabel('compacting')).toBe('compacting');
  });

  // Counted per type, each type in the order claude listed it first.
  it('names the work still running after the turn ended, counted by type', () => {
    expect(statusLabel('background', ['shell'])).toBe('Working in the background: 1 shell');
    expect(statusLabel('background', ['shell', 'subagent', 'shell'])).toBe('Working in the background: 2 shells, 1 subagent');
    expect(statusLabel('background', ['MCP task', 'MCP task'])).toBe('Working in the background: 2 MCP tasks');
  });

  // A status read back at launch, or work of a type the script could not read, says only what is known.
  it('says no more than that for background work it was told nothing about', () => {
    expect(statusLabel('background')).toBe('Working in the background');
    expect(statusLabel('background', [])).toBe('Working in the background');
  });

  it('names the work only for background', () => {
    expect(statusLabel('busy', ['shell'])).toBe('Working');
  });
});

const registry = ticketsNeedsYou();

/** Ticket T-`n`'s reasons, of the fixture's `types` by their own ids, which its full name prefixes, at `at`. */
const ticket = (n: number, at: number, ...types: string[]): NeedsYou[] => types.map((type) => ({ type: `${TICKETS}/${type}`, at, link: { kind: 'ticket', key: `T-${n}` } }));

/** What a line names links by: a kind of link as its plugin declares it, a ticket called by a word in capitals, by its key, any other link by `labels`, and each type by what it says, as the fixture's types say it. */
const wordsWith = (labels: Record<string, string> = {}): LinkWords => ({
  one: (kind) => ({ todo: 'todo item', ticket: 'QA ticket' })[kind],
  label: (link) => labels[link.key] ?? (link.kind === 'ticket' ? link.key : undefined),
  says: (type) => (type === 'todo.blocked' ? 'blocked' : (registry.types.find((each) => each.id === type)?.says ?? type)),
});

describe('needsYouLines', () => {
  const texts = (reasons: NeedsYou[], strength = APP_ORDER): string[] => needsYouLines(reasons, strength, wordsWith()).map((line) => line.text);

  it('says why a session needs you, by how the app closed while it ran', () => {
    expect(texts([wasRunning])).toEqual(['Was running when the app quit']);
    expect(texts([{ type: 'app.was-running', at: 1, how: 'ended' }])).toEqual(['Was running when the app ended without quitting']);
    expect(texts([{ type: 'app.was-running', at: 1, how: 'unknown' }])).toEqual(['Was running when the app last closed']);
  });

  it('says which day a reminder was for, from when it was marked', () => {
    expect(texts([{ type: 'app.reminder', at: new Date(2026, 10, 2, 9).getTime() }])).toEqual(['Reminder for ma 2 nov, 09:00']);
  });

  it("says which link changed and into what, by its category's place in the order, newest first within one", () => {
    // One answer's changes are a reason each at one moment, named together in the same order whatever order they are kept in.
    const reasons = [wasRunning, ...ticket(1, 8, 'ticket.review'), ...ticket(2, 1, 'ticket.done'), ...ticket(3, 2, 'ticket.reopened'), ...ticket(4, 3, 'ticket.rejected'), ...ticket(5, 4, 'ticket.blocked'), ...ticket(6, 0, 'ticket.review', 'ticket.failing')];
    expect(texts(reasons)).toEqual([
      'QA ticket T-5 — is blocked',
      'QA ticket T-4 — was sent back',
      'QA ticket T-6 — has failing checks, is ready for review',
      'QA ticket T-1 — is ready for review',
      'QA ticket T-3 — is open again',
      'Was running when the app quit',
      'QA ticket T-2 — is done',
    ]);
  });

  it("names one answer's changes in the order's order too", () => {
    const reasons = ticket(7, 1, 'ticket.reopened', 'ticket.review');
    expect(texts(reasons)).toEqual(['QA ticket T-7 — is ready for review, is open again']);
    expect(needsYouLines(reasons, APP_ORDER, wordsWith())[0]?.state).toBe(`needs:${TICKETS}/ticket.review`);
  });

  it("names a plugin's link by what its kind calls one and its label, each type by what it says, one moment's on one line", () => {
    const todo = (type: string, at: number) => ({ type, at, link: { kind: 'todo', key: 'review' } });
    expect(needsYouLines([todo('todo.blocked', 1), todo('todo.stale', 1)], APP_ORDER, wordsWith({ review: 'Review the contract' })).map((line) => line.text)).toEqual(['todo item Review the contract — blocked, todo.stale']);
  });

  it("names a plugin's link by its key while no label is known, and its kind by its id where the window does not know it", () => {
    expect(needsYouLines([{ type: 'todo.blocked', at: 1, link: { kind: 'todo', key: 'review' } }], APP_ORDER, wordsWith()).map((line) => line.text)).toEqual(['todo item review — blocked']);
    expect(needsYouLines([{ type: 'x.y', at: 1, link: { kind: 'story', key: 'S-1' } }], APP_ORDER, wordsWith()).map((line) => line.text)).toEqual(['story S-1 — x.y']);
  });

  it('follows an order of your own', () => {
    const reasons: NeedsYou[] = [wasRunning, ...ticket(2, 0, 'ticket.done')];
    expect(texts(reasons, strengthOf(['waiting', 'finish-up', 'busy', 'background', 'needs-you', 'ready', 'closed']))).toEqual(['QA ticket T-2 — is done', 'Was running when the app quit']);
  });

  it("names a ticket's changes from different answers on lines of their own", () => {
    const reasons = [...ticket(1, 1, 'ticket.failing'), ...ticket(1, 2, 'ticket.review')];
    expect(texts(reasons)).toEqual(['QA ticket T-1 — has failing checks', 'QA ticket T-1 — is ready for review']);
  });

  it('lists reasons of one category newest first', () => {
    const reminder: NeedsYou = { type: 'app.reminder', at: new Date(2026, 10, 2, 9).getTime() };
    expect(texts([reminder, { ...wasRunning, at: reminder.at + 1 }])).toEqual(['Was running when the app quit', 'Reminder for ma 2 nov, 09:00']);
    expect(texts([reminder, { ...wasRunning, at: reminder.at - 1 }])).toEqual(['Reminder for ma 2 nov, 09:00', 'Was running when the app quit']);
  });
});

describe('stateLines', () => {
  const states = (over: Partial<DotStates>): DotStates => ({ tab: undefined, status: undefined, background: [], reasons: [], acked: false, muted: false, ...over });
  const texts = (over: Partial<DotStates>, strength = APP_ORDER): string[] => stateLines(states(over), strength, wordsWith()).map((line) => line.text);

  it('lists every state, the one the dot shows first', () => {
    expect(texts({ status: 'busy', reasons: [wasRunning] })).toEqual(['Working', 'Needs you — was running when the app quit']);
    expect(texts({ status: 'ready', reasons: [wasRunning] })).toEqual(['Needs you — was running when the app quit', 'At its prompt']);
    expect(texts({ status: 'ready', reasons: [wasRunning] }, strengthOf(['waiting', 'busy', 'background', 'ready', 'needs-you', 'closed']))).toEqual(['At its prompt', 'Needs you — was running when the app quit']);
  });

  it('leads each reason with Needs you, keeping a word of its kind written in capitals', () => {
    expect(texts({ reasons: ticket(2, 0, 'ticket.done') })).toEqual(['Needs you — QA ticket T-2 — is done']);
  });

  it('leaves a reason bare for a surface whose heading says it, the status and the read mark as ever', () => {
    const bare = stateLines(states({ status: 'ready', reasons: [wasRunning], acked: true }), APP_ORDER, wordsWith(), false).map((line) => line.text);
    expect(bare).toEqual(['Was running when the app quit (read)', 'At its prompt']);
  });

  it("leads with what the tab says, and leaves a status nobody named last, as itself", () => {
    expect(texts({ tab: 'stopping', status: 'busy', reasons: [wasRunning] })).toEqual(['Stopping — waiting for claude to leave', 'Working', 'Needs you — was running when the app quit']);
    expect(texts({ status: 'compacting', reasons: [wasRunning] })).toEqual(['Needs you — was running when the app quit', 'compacting']);
  });

  it('marks read what the dot shows, every reason where it shows one, and a muted reason wherever it is', () => {
    expect(texts({ status: 'waiting', acked: true })).toEqual(['Waiting for you (read)']);
    expect(texts({ status: 'ready', reasons: [wasRunning, { type: 'app.reminder', at: 0 }], acked: true })).toEqual([
      'Needs you — was running when the app quit (read)',
      `Needs you — reminder for ${momentInLanguage(0)} (read)`,
      'At its prompt',
    ]);
    expect(texts({ status: 'busy', reasons: [wasRunning], muted: true })).toEqual(['Working','Needs you — was running when the app quit (read)']);
  });

  it('leads with the status a muted reason gives way to, unread', () => {
    expect(texts({ status: 'ready', reasons: [wasRunning], muted: true })).toEqual(['At its prompt', 'Needs you — was running when the app quit (read)']);
  });

  it('never marks a stop on its way read, since its claude is leaving', () => {
    expect(texts({ tab: 'stopping', acked: true })).toEqual(['Stopping — waiting for claude to leave']);
  });

  it('says nothing at all for a session with nothing to report', () => {
    // The hollow dot: no tooltip rather than an empty one, so closest() falls through to whatever it sits in.
    expect(texts({})).toEqual([]);
  });
});

describe('the words of a set-aside mark', () => {
  // Local times, as the dialog makes them: Thursday 29 October 2026, mid-afternoon.
  const thursday = new Date(2026, 9, 29, 15, 30).getTime();

  it('names a mark by its moment or as whenever', () => {
    expect(setAsideLabel({ due: new Date(2026, 10, 5, 9).getTime(), at: thursday })).toBe('Set aside until do 5 nov, 09:00');
    expect(setAsideLabel({ due: null, at: thursday })).toBe('Set aside, whenever');
    expect(setAsideUntil(null)).toBe(', whenever');
  });
});
