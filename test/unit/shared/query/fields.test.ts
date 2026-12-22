import { describe, it, expect } from 'vitest';

import { matches } from '../../../../src/shared/query/evaluate';
import { coreFields } from '../../../../src/shared/query/fields';
import { onlyLink } from '../../../../src/shared/query/link-facts';
import { parseQuery } from '../../../../src/shared/query/parse';
import type { SessionSummary } from '../../../../src/shared/types';
import { PAGE, TICKET, TICKETS, ticketsNeedsYou, ticketsReport, type TestTicket } from '../../../tickets';
import { session } from '../../renderer/fixtures';
import { ago, facts, NOW, only } from './facts';
import { registerSessionGroupings, type SessionGrouping } from '../../../../src/shared/plugins/groupings';

/** A plugin's grouping, which gives a field of the query by its full name and the free words its groups' names. */
const SHELVES: SessionGrouping = { name: 'acme/shelves/shelf', plugin: 'acme/shelves', words: 'a shelf', of: '/shelf', groups: '/shelves' };

/** Run `check` with the grouping registered, as the plugins in force register theirs, and none again after. */
function withShelves(check: () => void): void {
  const before = fields;
  registerSessionGroupings([SHELVES]);
  fields = coreFields(ticketsNeedsYou());
  try {
    check();
  } finally {
    registerSessionGroupings([]);
    fields = before;
  }
}

let fields = coreFields(ticketsNeedsYou());

const a = session({ id: 'a', title: 'a' });
const b = session({ id: 'b', title: 'b' });

/** The ids of the sessions a query holds, of `sessions`, which every query here reads. */
function found(text: string, known: Parameters<typeof facts>[0] = {}, sessions: readonly SessionSummary[] = [a, b]): string[] {
  const query = parseQuery(text, fields.fields);
  expect(query.problems).toEqual([]);
  return sessions.filter((each) => matches(each, query, fields, facts(known))).map((each) => each.id);
}

/** The tickets plugin telling of one page on each session named. */
const paged = (...ids: string[]) => ({ plugins: [ticketsReport({}, null, Object.fromEntries(ids.map((id) => [id, ['Mockup']])))] });
/** The tickets plugin telling of each session's tickets. */
const tickets = (bySession: Record<string, TestTicket[]>) => ({ plugins: [ticketsReport(bySession)] });

describe('is:', () => {
  it('holds each state for the session in it', () => {
    expect(found('is:working', { tabbed: only('a') })).toEqual(['a']);
    expect(found('is:running', { running: only('a') })).toEqual(['a']);
    expect(found('is:worktree', { worktree: only('a') })).toEqual(['a']);
    expect(found('is:gone', { gone: only('a') })).toEqual(['a']);
    expect(found('is:sibling', {}, [session({ id: 'a', isSibling: true }), b])).toEqual(['a']);
    expect(found('is:parent', { parent: only('a') })).toEqual(['a']);
    expect(found('is:child', { child: only('b') })).toEqual(['b']);
  });

  it('holds finished for a finished session, with a tab or without', () => {
    expect(found('is:finished', { tabbed: only('a'), finished: only('b') })).toEqual(['b']);
    expect(found('-is:working -is:finished', { tabbed: only('a'), finished: only('b') }, [a, b, session({ id: 'c' })])).toEqual(['c']);
  });

  it('holds ready-to-finish where every link of a kind that settles is settled, and none where one is open, unknown or none is linked', () => {
    const done = { n: 1, state: ['done'], settled: true };
    const linked = tickets({ settled: [done, { n: 2, state: ['dropped'], settled: true }], open: [done, { n: 3, state: ['open'], settled: false }], unknown: [done, { n: 9 }] });
    expect(found('is:ready-to-finish', linked, ['settled', 'open', 'unknown', 'none'].map((id) => session({ id })))).toEqual(['settled']);
  });

  it('holds ready-to-finish whatever links of a kind that never settles a session has, which neither settle it nor hold it back', () => {
    const linked = ticketsReport({ settled: [{ n: 1, state: ['done'], settled: true }] }, null, { settled: ['Mockup'], paged: ['Mockup'] });
    expect(found('is:ready-to-finish', { plugins: [linked] }, [session({ id: 'settled' }), session({ id: 'paged' })])).toEqual(['settled']);
  });
});

describe('has:, status: and needs:', () => {
  it('holds has: for a link of each kind', () => {
    expect(found(`has:${TICKET}`, tickets({ a: [{ n: 1 }] }))).toEqual(['a']);
    expect(found(`has:${PAGE}`, paged('b'))).toEqual(['b']);
  });

  it("lists has:'s values as the kinds of link were given", () => {
    expect(fields.fields.get('has')?.values?.map((value) => value.value)).toEqual([TICKET, PAGE]);
  });

  it("holds status: for what the session's claude is doing", () => {
    expect(found('status:waiting', { status: (s) => (s.id === 'a' ? 'waiting' : 'busy') })).toEqual(['a']);
  });

  it("holds needs: for any reason, a type or its category, claude's own ask counted as its type", () => {
    const merged = { reasons: (s: SessionSummary) => (s.id === 'a' ? [{ type: `${TICKETS}/ticket.done` as const, at: 1, link: { kind: TICKET, key: 'T-1' } }] : []) };
    expect(found('needs:any', merged)).toEqual(['a']);
    expect(found(`needs:${TICKETS}/ticket.done`, merged)).toEqual(['a']);
    expect(found('needs:finish-up', merged)).toEqual(['a']);
    expect(found('needs:your-turn', merged)).toEqual([]);
    expect(found('needs:ANY', merged)).toEqual(['a']);
    expect(found('needs:Finish-Up', merged)).toEqual(['a']);
    const asks = { claudeAsks: (s: SessionSummary) => (s.id === 'b' ? ('claude.asks' as const) : null) };
    expect(found('needs:any', asks)).toEqual(['b']);
    expect(found('needs:your-turn', asks)).toEqual(['b']);
  });
});

describe('names', () => {
  it("holds project:, a grouping's field and title: where the name contains the value, without regard to capitals", () => {
    const named = [session({ id: 'a', repoRoot: '/work/Claude-UI', title: 'Fix the Login' }), session({ id: 'b', repoRoot: '/work/other', title: 'other' })];
    expect(found('project:claude', {}, named)).toEqual(['a']);
    expect(found('title:login', {}, named)).toEqual(['a']);
    withShelves(() => expect(found('acme/shelves/shelf:"code rev"', { groupName: (s, grouping) => (grouping === SHELVES.name && s.id === 'a' ? 'Code reviews' : 'Elsewhere') }, named)).toEqual(['a']));
  });

  it('holds project:current for the project on show, and for every project while none is', () => {
    const named = [session({ id: 'a', repoRoot: '/work/claude-ui' }), session({ id: 'b', repoRoot: '/work/other' })];
    expect(found('project:current', { current: '/work/claude-ui' }, named)).toEqual(['a']);
    expect(found('-project:current', { current: '/work/claude-ui' }, named)).toEqual(['b']);
    expect(found('project:current', { current: null }, named)).toEqual(['a', 'b']);
    expect(found('-project:current', { current: null }, named)).toEqual([]);
  });

  it('reads project:current as the project on show, not as text in a name', () => {
    const named = [session({ id: 'a', repoRoot: '/work/current-work' }), session({ id: 'b', repoRoot: '/work/other' })];
    expect(found('project:current', { current: '/work/other' }, named)).toEqual(['b']);
    expect(found('project:curren', { current: '/work/other' }, named)).toEqual(['a']);
  });
});

describe('is:asking', () => {
  it('holds for a session that asks for you now, and not for one with reasons it does not ask for', () => {
    const reason = { type: `${TICKETS}/ticket.done`, at: 1, link: { kind: TICKET, key: 'T-1' } } as const;
    expect(found('is:asking', { asking: only('a'), reasons: () => [reason] })).toEqual(['a']);
  });
});

describe('moments', () => {
  it('holds active: counted in whole days from midnight, so a session active 30 days ago to the hour is not yet before today-30d', () => {
    const old = session({ id: 'old', lastActivity: ago(31) });
    const edge = session({ id: 'edge', lastActivity: ago(30) });
    const fresh = session({ id: 'fresh', lastActivity: ago(1) });
    expect(found('active:<today-30d', {}, [old, edge, fresh])).toEqual(['old']);
    expect(found('active:>=today-7d', {}, [old, edge, fresh])).toEqual(['fresh']);
  });

  it('works the day out again when the time it is asked at moves to another day', () => {
    const edge = session({ id: 'edge', lastActivity: ago(30) });
    expect(found('active:<today-30d', {}, [edge])).toEqual([]);
    expect(found('active:<today-30d', { now: NOW + 86_400_000 }, [edge])).toEqual(['edge']);
  });
});

describe("a kind's own fields, by the kind's full name: acme/tickets/ticket: and acme/tickets/ticket.state:", () => {
  const mine = session({ id: 'a' });
  const theirs = session({ id: 'b' });
  const known = tickets({ a: [{ n: 12, role: 'owner', state: ['open', 'review'] }], b: [{ n: 34, role: 'watcher', state: ['open', 'failing'] }] });

  it('holds the role field by your role, by number, and by key without regard to capitals', () => {
    expect(found(`${TICKET}:owner`, known, [mine, theirs])).toEqual(['a']);
    expect(found(`${TICKET}:34`, known, [mine, theirs])).toEqual(['b']);
    expect(found(`${TICKET}:t-12`, known, [mine, theirs])).toEqual(['a']);
  });

  it('holds the state field for a ticket in any of the states named', () => {
    expect(found(`${TICKET}.state:review`, known, [mine, theirs])).toEqual(['a']);
    expect(found(`${TICKET}.state:done,failing`, known, [mine, theirs])).toEqual(['b']);
  });

  it('does not read the bare name the kind had before names were full', () => {
    expect(parseQuery('ticket.state:review has:ticket', fields.fields, fields.formerly).problems.map((problem) => problem.message)).toEqual([
      `There is no field ticket.state:; it is ${TICKET}.state: now.`,
      `ticket is not a value of has:; it is ${TICKET} now.`,
    ]);
  });

  it('gives the tokens a value carries as its tokens, and none known where the plugin did not say them for one', () => {
    const both = session({ id: 'both' });
    const state = fields.fields.get(`${TICKET}.state`)!;
    const commented = (byNumber: Record<number, string[] | null>) => tickets({ both: [12, 34].map((n) => ({ n, state: [{ value: 'commented', tokens: byNumber[n] ?? null }] })) });
    expect(state.tokensOf?.(both, 'commented', facts(commented({ 12: ['c1'], 34: ['c2'] })))).toEqual(['c1', 'c2']);
    expect(state.tokensOf?.(both, 'commented', facts(commented({ 12: ['c1'], 34: null })))).toBeNull();
    expect(state.tokensOf?.(both, 'review', facts(commented({ 12: ['c1'] })))).toEqual([]);
  });

  it('holds role and state on one ticket together only once the query reads that one ticket (`onlyLink`)', () => {
    const two = session({ id: 'two' });
    const split = facts(tickets({ two: [{ n: 12, role: 'owner', state: ['open'] }, { n: 34, role: 'watcher', state: ['rejected'] }] }));
    const query = parseQuery(`${TICKET}:owner ${TICKET}.state:rejected`, fields.fields);
    expect(matches(two, query, fields, split)).toBe(true);
    const [first, second] = split.links(two);
    expect([matches(two, query, fields, onlyLink(split, first)), matches(two, query, fields, onlyLink(split, second))]).toEqual([false, false]);
    const together = facts(tickets({ two: [{ n: 12, role: 'owner', state: ['open'] }, { n: 34, role: 'owner', state: ['rejected'] }] }));
    expect(matches(two, query, fields, onlyLink(together, together.links(two)[1]))).toBe(true);
  });

  it('leaves links of another kind as they are when it narrows to one ticket', () => {
    const both = session({ id: 'b' });
    const known = facts({ plugins: [ticketsReport({ b: [{ n: 12 }, { n: 34 }] }, null, { b: ['Mockup'] })] });
    expect(onlyLink(known, known.links(both)[0]).links(both).map((link) => link.kind)).toEqual([TICKET, PAGE]);
  });
});

describe('free words', () => {
  const titled = session({ id: 'a', title: 'login page', firstMessage: 'fix it', cwd: '/work/app' });
  const joined = session({ id: 'b', title: 'quick fix', firstMessage: 'login later' });

  it('holds each word in one text of any source, so words need not stand together', () => {
    expect(found('fix login', {}, [titled, joined])).toEqual(['a', 'b']);
  });

  it('holds a quoted phrase only where one text has it whole, never across two texts', () => {
    expect(found('"fix login"', {}, [titled, joined])).toEqual([]);
    expect(found('"login page"', {}, [titled, joined])).toEqual(['a']);
  });

  it("holds a word in a session's id only from the id's start or its end, without regard to capitals", () => {
    const idOf = session({ id: '563e7e99-2908-4b2b-adf6-544b4e30cb41', title: 'x', firstMessage: '', cwd: '/w' });
    expect(found('563E7E99', {}, [idOf])).toEqual([idOf.id]);
    expect(found('4E30CB41', {}, [idOf])).toEqual([idOf.id]);
    expect(found(idOf.id, {}, [idOf])).toEqual([idOf.id]);
    expect(found('2908', {}, [idOf])).toEqual([]);
  });

  it("holds a phrase never across a link's name and its title, which are texts of their own", () => {
    const titled = tickets({ a: [{ n: 12, title: 'Fix the tick' }] });
    expect(found('"T-12 Fix"', titled)).toEqual([]);
    expect(found('"Fix the"', titled)).toEqual(['a']);
  });

  it("holds a word in the group's name, the folder and a link's name or title", () => {
    withShelves(() => expect(found('shelf', { groupName: (s, grouping) => (grouping === SHELVES.name && s.id === 'b' ? 'Shelf' : undefined) })).toEqual(['b']));
    expect(found('work/app', {}, [titled, joined])).toEqual(['a']);
    expect(found('36773', tickets({ a: [{ n: 36773 }] }))).toEqual(['a']);
    expect(found('scheduler', tickets({ a: [{ n: 36773, title: 'Scheduler tick' }] }))).toEqual(['a']);
  });
});

describe('the query', () => {
  it('holds every session for an empty query', () => {
    expect(found('')).toEqual(['a', 'b']);
  });

  it('holds an OR across kinds of filter, a NOT, and the two combined', () => {
    const c = session({ id: 'c' });
    const known = { worktree: only('a'), running: only('b', 'c'), finished: only('c') };
    expect(found('is:worktree OR is:running', known, [a, b, c])).toEqual(['a', 'b', 'c']);
    expect(found('-is:worktree', known, [a, b, c])).toEqual(['b', 'c']);
    expect(found('-is:running is:worktree OR is:finished', known, [a, b, c])).toEqual(['a', 'c']);
  });
});
