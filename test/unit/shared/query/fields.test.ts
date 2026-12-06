import { describe, it, expect } from 'vitest';

import { matches } from '../../../../src/shared/query/evaluate';
import type { PrState } from '../../../../src/shared/query/facts';
import { coreFields } from '../../../../src/shared/query/fields';
import { onlyLink } from '../../../../src/shared/query/link-facts';
import { parseQuery } from '../../../../src/shared/query/parse';
import type { SessionSummary } from '../../../../src/shared/types';
import { bundledNeedsYou } from '../../../renderer/support/needs-you';
import { session } from '../../renderer/fixtures';
import { artifactsReport } from '../../../plugins';
import { ago, facts, NOW, only } from './facts';

const fields = coreFields(bundledNeedsYou());

const a = session({ id: 'a', title: 'a' });
const b = session({ id: 'b', title: 'b' });

/** The ids of the sessions a query holds, of `sessions`, which every query here reads. */
function found(text: string, known: Parameters<typeof facts>[0] = {}, sessions: readonly SessionSummary[] = [a, b]): string[] {
  const query = parseQuery(text, fields.fields);
  expect(query.problems).toEqual([]);
  return sessions.filter((each) => matches(each, query, fields, facts(known))).map((each) => each.id);
}

const pr = (number: number, repository = 'acme/app'): SessionSummary['prs'][number] => ({ repository, number, url: `https://github.com/${repository}/pull/${number}` });
/** The artifacts plugin telling of one artifact on each session named. */
const published = (...ids: string[]) => ({ plugins: [artifactsReport(Object.fromEntries(ids.map((id) => [id, [{ url: 'https://claude.ai/artifact/x', title: 'Mockup', seq: 1, source: '/pad/x.html', at: '' }]])))] });
const statesBy = (byNumber: Record<number, PrState[]>) => (each: SessionSummary['prs'][number]): ReadonlySet<PrState> => new Set(byNumber[each.number] ?? []);

describe('is:', () => {
  it('holds each state for the session in it', () => {
    expect(found('is:working', { tabbed: only('a') })).toEqual(['a']);
    expect(found('is:running', { running: only('a') })).toEqual(['a']);
    expect(found('is:set-aside', { setAside: (s) => (s.id === 'a' ? { due: null, at: 1 } : undefined) })).toEqual(['a']);
    expect(found('is:pinned', { pinned: only('a') })).toEqual(['a']);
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

  it('holds ready-to-finish where every PR linked is merged or closed, and none where one is open, unknown or none is linked', () => {
    const settled = session({ id: 'settled', prs: [pr(1), pr(2)] });
    const open = session({ id: 'open', prs: [pr(1), pr(3)] });
    const unknown = session({ id: 'unknown', prs: [pr(1), pr(9)] });
    const none = session({ id: 'none' });
    expect(found('is:ready-to-finish', { github: { states: statesBy({ 1: ['merged'], 2: ['closed'], 3: ['open'] }) } }, [settled, open, unknown, none])).toEqual(['settled']);
  });

  it('holds ready-to-finish whatever artifacts a session published, which neither settle it nor hold it back', () => {
    const merged = { github: { states: statesBy({ 1: ['merged'] }) } };
    const settledWithArtifact = session({ id: 'settled', prs: [pr(1)] });
    const artifactOnly = session({ id: 'artifact' });
    expect(found('is:ready-to-finish', { ...merged, ...published('settled', 'artifact') }, [settledWithArtifact, artifactOnly])).toEqual(['settled']);
  });
});

describe('has:, status: and needs:', () => {
  it('holds has: for a PR linked, an artifact published and a note kept', () => {
    expect(found('has:pr', {}, [session({ id: 'a', prs: [pr(1)] }), b])).toEqual(['a']);
    expect(found('has:artifact', published('b'))).toEqual(['b']);
    expect(found('has:note', { note: (s) => (s.id === 'a' ? 'why' : undefined) })).toEqual(['a']);
  });

  it("lists has:'s values as the kinds of link were given, then the note", () => {
    expect(fields.fields.get('has')?.values?.map((value) => value.value)).toEqual(['pr', 'artifact', 'note']);
  });

  it("holds status: for what the session's claude is doing", () => {
    expect(found('status:waiting', { status: (s) => (s.id === 'a' ? 'waiting' : 'busy') })).toEqual(['a']);
  });

  it("holds needs: for any reason, a type or its category, claude's own ask counted as its type", () => {
    const merged = { reasons: (s: SessionSummary) => (s.id === 'a' ? [{ type: 'pr.merged' as const, at: 1, link: { kind: 'pr', key: 'acme/app#1' } }] : []) };
    expect(found('needs:any', merged)).toEqual(['a']);
    expect(found('needs:pr.merged', merged)).toEqual(['a']);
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
  it('holds project:, group: and title: where the name contains the value, without regard to capitals', () => {
    const named = [session({ id: 'a', repoRoot: '/work/Claude-UI', title: 'Fix the Login' }), session({ id: 'b', repoRoot: '/work/other', title: 'other' })];
    expect(found('project:claude', {}, named)).toEqual(['a']);
    expect(found('title:login', {}, named)).toEqual(['a']);
    expect(found('group:"code rev"', { groupName: (s) => (s.id === 'a' ? 'Code reviews' : 'Elsewhere') }, named)).toEqual(['a']);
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
    const reason = { type: 'pr.merged', at: 1, link: { kind: 'pr', key: 'acme/app#1' } } as const;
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

  it('holds kept: and due: only for a session that has that moment', () => {
    expect(found('kept:>=today-30d', { kept: (s) => (s.id === 'a' ? NOW - 86_400_000 : undefined) })).toEqual(['a']);
    expect(found('due:tomorrow', { setAside: (s) => (s.id === 'a' ? { due: NOW + 86_400_000, at: 1 } : { due: null, at: 1 }) })).toEqual(['a']);
  });
});

describe('pr: and pr.state:', () => {
  const mine = session({ id: 'a', prs: [pr(12, 'Acme/App')] });
  const theirs = session({ id: 'b', prs: [pr(34)] });
  const known = { github: { role: (each: SessionSummary['prs'][number]) => (each.number === 12 ? ('own' as const) : ('reviewing' as const)), states: statesBy({ 12: ['open', 'approved'], 34: ['open', 'checks-failed'] }) } };

  it('holds pr: by your role, by number, and by reference without regard to the capitals of its repository', () => {
    expect(found('pr:own', known, [mine, theirs])).toEqual(['a']);
    expect(found('pr:34', known, [mine, theirs])).toEqual(['b']);
    expect(found('pr:acme/app#12', known, [mine, theirs])).toEqual(['a']);
  });

  it('holds pr.state: for a PR in any of the states named', () => {
    expect(found('pr.state:approved', known, [mine, theirs])).toEqual(['a']);
    expect(found('pr.state:merged,checks-failed', known, [mine, theirs])).toEqual(['b']);
  });

  it('holds pr.state: for commits since your review and your review asked', () => {
    const reviewed = { github: { states: statesBy({ 12: ['open', 'new-commits'], 34: ['open', 'review-asked'] }) } };
    expect(found('pr.state:new-commits', reviewed, [mine, theirs])).toEqual(['a']);
    expect(found('pr.state:review-asked', reviewed, [mine, theirs])).toEqual(['b']);
  });

  it('gives the reviews asking for changes as the tokens of pr.state:changes-requested, and none known where GitHub did not say for one', () => {
    const both = session({ id: 'both', prs: [pr(12), pr(34)] });
    const state = fields.fields.get('pr.state')!;
    const asking = (byNumber: Record<number, string[] | null>) => ({ github: { states: statesBy({ 12: ['changes-requested'], 34: ['changes-requested'] }), reviewsAsking: (each: SessionSummary['prs'][number]) => byNumber[each.number] ?? null } });
    expect(state.tokensOf?.(both, 'changes-requested', facts(asking({ 12: ['PRR_a'], 34: ['PRR_b'] })))).toEqual(['PRR_a', 'PRR_b']);
    expect(state.tokensOf?.(both, 'changes-requested', facts(asking({ 12: ['PRR_a'], 34: null })))).toBeNull();
    expect(state.tokensOf?.(both, 'approved', facts(asking({ 12: ['PRR_a'] })))).toEqual([]);
  });

  it('holds role and state on one PR together only once the query reads that one PR (`onlyLink`)', () => {
    const two = session({ id: 'two', prs: [pr(12), pr(34)] });
    const split = facts({ github: { role: (each) => (each.number === 12 ? 'own' : 'reviewing'), states: statesBy({ 12: ['open'], 34: ['changes-requested'] }) } });
    const query = parseQuery('pr:own pr.state:changes-requested', fields.fields);
    expect(matches(two, query, fields, split)).toBe(true);
    const [first, second] = split.links(two);
    expect([matches(two, query, fields, onlyLink(split, first)), matches(two, query, fields, onlyLink(split, second))]).toEqual([false, false]);
    const together = facts({ github: { role: () => 'own', states: statesBy({ 12: ['open'], 34: ['changes-requested'] }) } });
    expect(matches(two, query, fields, onlyLink(together, together.links(two)[1]))).toBe(true);
  });

  it('leaves links of another kind as they are when it narrows to one PR', () => {
    const both = session({ id: 'b', prs: [pr(12), pr(34)] });
    const known = facts(published('b'));
    expect(onlyLink(known, known.links(both)[0]).links(both).map((link) => link.kind)).toEqual(['pr', 'artifact']);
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

  it("holds a phrase never across a PR's reference and its title, which are texts of their own", () => {
    const linked = session({ id: 'a', prs: [pr(12)] });
    const titled = { github: { title: () => 'Fix the tick' } };
    expect(found('"#12 Fix"', titled, [linked, b])).toEqual([]);
    expect(found('"Fix the"', titled, [linked, b])).toEqual(['a']);
  });

  it("holds a word in the note, the group's name, the folder and a PR's number or title", () => {
    expect(found('why', { note: (s) => (s.id === 'a' ? 'why so' : undefined) })).toEqual(['a']);
    expect(found('shelf', { groupName: (s) => (s.id === 'b' ? 'Shelf' : undefined) })).toEqual(['b']);
    expect(found('work/app', {}, [titled, joined])).toEqual(['a']);
    const linked = session({ id: 'a', prs: [pr(36773)] });
    expect(found('36773', {}, [linked, b])).toEqual(['a']);
    expect(found('scheduler', { github: { title: (each) => (each.number === 36773 ? 'Scheduler tick' : undefined) } }, [linked, b])).toEqual(['a']);
  });
});

describe('the query', () => {
  it('holds every session for an empty query', () => {
    expect(found('')).toEqual(['a', 'b']);
  });

  it('holds an OR across kinds of filter, a NOT, and the two combined', () => {
    const c = session({ id: 'c' });
    const known = { pinned: only('a'), running: only('b', 'c'), setAside: (s: SessionSummary) => (s.id === 'c' ? { due: null, at: 1 } : undefined) };
    expect(found('is:pinned OR is:running', known, [a, b, c])).toEqual(['a', 'b', 'c']);
    expect(found('-is:pinned', known, [a, b, c])).toEqual(['b', 'c']);
    expect(found('-is:running is:pinned OR is:set-aside', known, [a, b, c])).toEqual(['a', 'c']);
  });
});
