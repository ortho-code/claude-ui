import { describe, it, expect } from 'vitest';

import { indexPluginLinks } from '../../../../src/renderer/links/plugin-index';
import { store } from '../../../../src/renderer/state/app';
import { linksChangeMarks, type MarkingView } from '../../../../src/renderer/status/links-marking';
import type { MatchSeen } from '../../../../src/shared/query/match-changes';
import { isLinkReason, withChanges, type NeedsYouChange, type NeedsYouRegistry } from '../../../../src/shared/status/needs-you';
import { markedWithHistory, resolvedNeedsYou, type NeedsYouMarks } from '../../../../src/shared/status/session-marks';
import type { NeedsYou, SessionSummary } from '../../../../src/shared/types';
import { TICKET, TICKETS, ticketKinds, ticketsNeedsYou, ticketsReport, type TestTicket } from '../../../tickets';
import { session } from '../fixtures';

/**
 * What a plugin's runs do to the needs-you marks, told as scenarios over the tickets fixture: sessions, then what the plugin tells of ticket T-7 in turn, then the reasons that stand and what each session's history says.
 * The driver below is the one part that knows how the marking is reached, the window's marking of what a plugin tells (`linksChangeMarks`); the scenarios say only what a person would see.
 */

/** Everything the scenarios can vary about the world a run lands in. */
interface Setting {
  sessions: SessionSummary[];
  finished?: string[];
  /** The sessions with a tab, as main says them on a kind's first look. */
  open?: string[];
  /** The sessions a plugin's hold is on. */
  held?: string[];
  registry?: NeedsYouRegistry;
}

/** What the plugin last told of T-7, what the types last saw, and the marks with their history. */
interface World {
  setting: Setting;
  told: TestTicket | null;
  matchSeen: MatchSeen | null;
  marks: NeedsYouMarks;
  at: number;
}

/** T-7 as the plugin tells of it: yours, in `state`, with whatever else the scenario gives. */
const t7 = (state: TestTicket['state'], more: Partial<TestTicket> = {}): TestTicket => ({ n: 7, role: 'owner', state, ...more });
const OPEN = t7(['open']);
const DONE = t7(['done'], { settled: true });

/** The fixture's needs-you types the scenarios see marked, by their full names. */
const types = {
  blocked: `${TICKETS}/ticket.blocked`,
  commented: `${TICKETS}/ticket.commented`,
  done: `${TICKETS}/ticket.done`,
  reopened: `${TICKETS}/ticket.reopened`,
  review: `${TICKETS}/ticket.review`,
};

/** A session linking T-7. */
const linking7 = (id: string): SessionSummary => session({ id });

/** The app's and the fixture's types with `changes` applied by id, as `needsYou` in settings.json does. */
function typesWith(changes: Record<string, NeedsYouChange>): NeedsYouRegistry {
  const { registry, problems } = withChanges(ticketsNeedsYou(), changes);
  if (problems.length > 0) throw new Error(problems.join('\n'));
  return registry;
}

/** A world in which the types have looked before, but the plugin has not yet told of the ticket the sessions link. */
const world = (setting: Setting): World => ({ setting, told: null, matchSeen: {}, marks: { needsYou: {}, needsYouHistory: {} }, at: 1000 });

/** The first launch ever: the types never looked. */
const firstLaunch = (setting: Setting): World => ({ ...world(setting), matchSeen: null });

/** The store as the window holds it once the plugin told of T-7: the sessions, the marks, the types, and the plugin's report. */
function viewOf(w: World, told: TestTicket, problem: string | null): MarkingView {
  const { setting } = w;
  return {
    ...store.get(),
    sessions: setting.sessions,
    finished: new Map((setting.finished ?? []).map((id) => [id, 1])),
    needsYou: new Map(Object.entries(w.marks.needsYou)),
    needsYouTypes: setting.registry ?? ticketsNeedsYou(),
    pluginKinds: ticketKinds,
    pluginLinks: indexPluginLinks([ticketsReport(Object.fromEntries(setting.sessions.map((each) => [each.id, [told]])), problem)]),
  };
}

/** The world after the plugin told `ticket` of T-7, or could not tell with `problem`, its last word kept, carried out as the window carries it out: settle, keep what is seen, mark. */
function told(before: World, ticket: TestTicket, problem: string | null = null): World {
  const { setting } = before;
  const at = before.at + 1000;
  const now = problem === null ? ticket : (before.told ?? ticket);
  const done = linksChangeMarks({ matchSeen: before.matchSeen, view: viewOf(before, now, problem), at });
  let marks = resolvedNeedsYou(before.marks, done.resolved, at);
  const waiting = new Set([...(setting.open ?? []), ...(setting.held ?? [])]);
  for (const mark of done.marks) marks = markedWithHistory(marks, mark.ids, mark.reasons, at);
  for (const mark of done.firstRun) marks = markedWithHistory(marks, mark.ids.filter((id) => waiting.has(id)), mark.reasons, at);
  return { setting, told: now, matchSeen: done.matchSeen ?? before.matchSeen, marks, at };
}

/** `world` after each of `tickets` in turn. */
const after = (start: World, ...tickets: TestTicket[]): World => tickets.reduce((w, ticket) => told(w, ticket), start);

/** The reasons each session has now, by type, in the order they stand. */
const standing = (w: World): Record<string, string[]> => Object.fromEntries(Object.entries(w.marks.needsYou).map(([id, reasons]) => [id, reasons.map((reason: NeedsYou) => reason.type)]));

/** What settled each session's reasons, newest first, as `type by`. */
const history = (w: World): Record<string, string[]> => Object.fromEntries(Object.entries(w.marks.needsYouHistory).map(([id, settled]) => [id, settled.map((entry) => `${entry.type} ${entry.by}`)]));

describe('what a plugin telling of its links marks', () => {
  it('marks every unfinished session that links the ticket, and no finished one', () => {
    const w = after(world({ sessions: [linking7('a'), linking7('b'), linking7('c')], finished: ['c'] }), OPEN, t7(['blocked']));
    expect(standing(w)).toEqual({ a: [types.blocked], b: [types.blocked] });
  });

  it('marks nothing for a ticket seen for the first time, whatever it holds, and marks its next change', () => {
    const start = world({ sessions: [linking7('a')] });
    expect(standing(after(start, DONE))).toEqual({});
    expect(standing(after(start, t7(['blocked']), t7(['blocked', 'review'])))).toEqual({ a: [types.review] });
  });

  it('marks on the first launch ever only the sessions with a tab or a hold on their reasons, for what their ticket already needs you for', () => {
    const w = after(firstLaunch({ sessions: [linking7('tab'), linking7('held'), linking7('ended')], open: ['tab'], held: ['held'] }), t7(['blocked', 'review']));
    expect(standing(w)).toEqual({ tab: [types.blocked, types.review], held: [types.blocked, types.review] });
  });

  it('marks each change that needs you, several at once in the order its kind’s standing names their types, and nothing for one that does not', () => {
    const start = world({ sessions: [linking7('a')] });
    expect(standing(after(start, OPEN, t7(['open', 'stale'])))).toEqual({});
    expect(standing(after(start, OPEN, t7(['review', 'blocked'])))).toEqual({ a: [types.blocked, types.review] });
    expect(standing(after(start, OPEN, DONE))).toEqual({ a: [types.done] });
  });

  it('marks a type only for the roles it lists, and not at all once switched off', () => {
    expect(standing(after(world({ sessions: [linking7('a')] }), t7(['open'], { role: 'watcher' }), t7(['blocked'], { role: 'watcher' })))).toEqual({});
    expect(standing(after(world({ sessions: [linking7('a')] }), OPEN, t7(['blocked'])))).toEqual({ a: [types.blocked] });
    expect(standing(after(world({ sessions: [linking7('a')], registry: typesWith({ [types.blocked]: { enabled: false } }) }), OPEN, t7(['blocked'])))).toEqual({});
    const watching = (state: TestTicket['state']): TestTicket => t7(state, { role: 'watcher' });
    expect(standing(after(world({ sessions: [linking7('a')], registry: typesWith({ [types.review]: { roles: ['owner', 'watcher'] } }) }), watching(['open']), watching(['review'])))).toEqual({ a: [types.review] });
  });

  it('changes nothing while the plugin cannot tell, and marks the change against what was seen before once it can', () => {
    const before = after(world({ sessions: [linking7('a')] }), t7(['blocked']));
    const failed = told(told(before, DONE, 'the tracker did not answer'), OPEN, 'the tracker did not answer');
    expect(standing(failed)).toEqual({});
    expect(standing(told(failed, t7(['blocked', 'review'])))).toEqual({ a: [types.review] });
  });

  it('marks a done ticket open again with a type that says where it came from, with everything it holds then', () => {
    expect(standing(after(world({ sessions: [linking7('a')] }), DONE, t7(['open', 'blocked'])))).toEqual({ a: [types.blocked, types.reopened] });
  });

  it('marks again for a new token while the state holds, and not for one of two going', () => {
    const commented = (...ids: string[]): TestTicket => t7(['open', { value: 'commented', tokens: ids }], { role: 'watcher' });
    const twice = after(world({ sessions: [linking7('a')] }), t7(['open'], { role: 'watcher' }), commented('c1'), commented('c1', 'c2'));
    expect(history(twice)).toEqual({ a: [`${types.commented} replaced`] });
    expect(standing(twice)).toEqual({ a: [types.commented] });
    expect(history(told(twice, commented('c2')))).toEqual(history(twice));
  });

  it('marks once while the state holds, and not again for the same state told again', () => {
    const w = after(world({ sessions: [linking7('a')] }), OPEN, t7(['blocked']), t7(['blocked']));
    expect({ standing: standing(w), history: history(w) }).toEqual({ standing: { a: [types.blocked] }, history: {} });
  });

  it('settles a reason whose type settles once its state stops holding, and leaves one that stays standing', () => {
    const start = after(world({ sessions: [linking7('a')] }), OPEN);
    const each = (ticket: TestTicket, then: TestTicket): { standing: Record<string, string[]>; history: Record<string, string[]> } => {
      const w = after(start, ticket, then);
      return { standing: standing(w), history: history(w) };
    };
    expect(each(t7(['blocked']), OPEN)).toEqual({ standing: {}, history: { a: [`${types.blocked} resolved`] } });
    expect(each(t7(['review']), OPEN)).toEqual({ standing: { a: [types.review] }, history: {} });
  });

  it('replaces a standing reason with the ticket’s next change, which settles it as replaced', () => {
    const w = after(world({ sessions: [linking7('a')] }), OPEN, t7(['review']), DONE);
    expect({ standing: standing(w), history: history(w) }).toEqual({ standing: { a: [types.done] }, history: { a: [`${types.review} replaced`] } });
  });

  it('marks nothing for a value coming to be known, and marks its next change', () => {
    const watching = (state: TestTicket['state'], untold?: string[]): TestTicket => t7(state, { role: 'watcher', ...(untold === undefined ? {} : { untold }) });
    const known = after(world({ sessions: [linking7('a')] }), watching(['open'], ['commented']), watching(['open', { value: 'commented', tokens: ['c1'] }]));
    expect(standing(known)).toEqual({});
    expect(standing(told(known, watching(['open', { value: 'commented', tokens: ['c1', 'c2'] }])))).toEqual({ a: [types.commented] });
  });

  it('tells each change apart, so one there already marks nothing when another clears, and one coming beside a standing one still marks', () => {
    const start = world({ sessions: [linking7('a')] });
    expect(history(after(start, t7(['blocked', 'review']), t7(['review'])))).toEqual({});
    expect(standing(after(start, t7(['blocked']), t7(['blocked', 'review'])))).toEqual({ a: [types.review] });
  });

  it('names the ticket in a reason by its kind and key, as the plugin keys it', () => {
    const w = after(world({ sessions: [linking7('a')] }), OPEN, t7(['blocked']));
    expect(w.marks.needsYou.a.map((reason) => (isLinkReason(reason) ? reason.link : null))).toEqual([{ kind: TICKET, key: 'T-7' }]);
  });

  it('settles every reason whose state stopped holding at once, once the ticket is done', () => {
    const all = after(world({ sessions: [linking7('a')] }), OPEN, t7(['blocked', 'open', { value: 'commented', tokens: ['c1'] }], { role: 'owner' }), DONE);
    expect(standing(all)).toEqual({ a: [types.done] });
    expect(history(all).a).toEqual([`${types.blocked} resolved`]);
  });

  it('marks a session that came to link the ticket since the last run with the others', () => {
    const before = after(world({ sessions: [linking7('a')] }), OPEN);
    const w = told({ ...before, setting: { ...before.setting, sessions: [linking7('a'), linking7('b')] } }, t7(['blocked']));
    expect(standing(w)).toEqual({ a: [types.blocked], b: [types.blocked] });
  });
});
