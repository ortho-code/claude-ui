import { describe, it, expect } from 'vitest';
import { coreFields } from '../../../../src/shared/query/fields';
import { holdsOfLink, matchChanges, matchingNow, matchSeenOf, pairKey, type MatchSeen, type Watched } from '../../../../src/shared/query/match-changes';
import { parseQuery, type Query } from '../../../../src/shared/query/parse';
import type { SessionSummary } from '../../../../src/shared/types';
import { bundledNeedsYou } from '../../../renderer/support/needs-you';
import { session } from '../../renderer/fixtures';
import { prsReports } from '../../../plugins';
import { facts } from './facts';

const fields = coreFields(bundledNeedsYou());

/** The PRs of acme/app each session made here links, by number: what the github plugin prints of it. */
const linkedNumbers = new Map<string, number[]>();

/** A session linking the PRs numbered. */
const linking = (id: string, ...numbers: number[]): SessionSummary => {
  linkedNumbers.set(id, numbers);
  return session({ id });
};

const parsed = (text: string): Query => {
  const query = parseQuery(text, fields.fields);
  expect(query.problems).toEqual([]);
  return query;
};

/** A query watched per PR. */
const watching = (id: string, when: string, from: string | null = null): Watched => ({ id, of: 'pr', when: parsed(when), from: from === null ? null : parsed(from), text: [when, from].join('\n') });

/** What GitHub says of each PR, by number: its states, the reviews asking for changes where given, and the states it cannot tell. */
interface Github {
  states: Record<number, string[]>;
  asking?: Record<number, string[] | null>;
  untold?: Record<number, string[]>;
}

/** The facts of a look at GitHub saying `github`, as the github plugin tells them of each session's PRs; changes requested with the reviews asking for them as its tokens, none known where not given. */
const factsOf = (github: Github) =>
  facts({
    plugins: prsReports(
      Object.fromEntries(
        [...linkedNumbers].map(([id, numbers]) => [
          id,
          numbers.map((n) => ({
            n,
            state: (github.states[n] ?? []).map((state) => (state === 'changes-requested' ? { value: state, tokens: github.asking?.[n] ?? null } : state)),
            ...(github.untold?.[n] === undefined ? {} : { untold: github.untold[n] }),
          })),
        ]),
      ),
    ),
  });

/** One look at `sessions` with GitHub saying `github`, from what was `seen`. */
function look(sessions: SessionSummary[], watched: Watched[], github: Github, seen: MatchSeen, known = true) {
  return matchChanges({ sessions, sessionKey: (s) => s.id, watched, fields, facts: factsOf(github), known: () => known, seen });
}

/** What started, as `watched session #number`. */
const said = (result: ReturnType<typeof look>): string[] => result.started.map((c) => `${c.watched} ${c.session} ${c.link.label}`);

/** The looks in turn, each from what the one before saw, and what the last one said. */
function after(sessions: SessionSummary[], watched: Watched[], ...looks: Github[]) {
  let seen: MatchSeen = {};
  let last = look(sessions, watched, looks[0], seen);
  for (const github of looks) {
    last = look(sessions, watched, github, seen);
    seen = last.seen;
  }
  return last;
}

describe('what started matching', () => {
  const conflict = watching('conflict', 'pr.state:conflict');

  it('records a link seen for the first time and starts nothing, whatever it matches', () => {
    const first = look([linking('a', 7)], [conflict], { states: { 7: ['open', 'conflict'] } }, {});
    expect(said(first)).toEqual([]);
    expect(first.seen.conflict.pairs[pairKey('a', 'github.com/acme/app#7')]).toEqual({ m: true, t: [] });
  });

  it('starts a link that comes to match, and says nothing while it goes on matching or once it no longer does', () => {
    const sessions = [linking('a', 7)];
    expect(said(after(sessions, [conflict], { states: { 7: ['open'] } }, { states: { 7: ['open', 'conflict'] } }))).toEqual(['conflict a #7']);
    expect(said(after(sessions, [conflict], { states: { 7: ['open', 'conflict'] } }, { states: { 7: ['open', 'conflict', 'draft'] } }))).toEqual([]);
    expect(said(after(sessions, [conflict], { states: { 7: ['open', 'conflict'] } }, { states: { 7: ['open'] } }))).toEqual([]);
  });

  it('looks at each link on its own, so a second PR coming to match starts while the first matches already', () => {
    const asked = after([linking('a', 7, 9)], [conflict], { states: { 7: ['open', 'conflict'], 9: ['open'] } }, { states: { 7: ['open', 'conflict'], 9: ['open', 'conflict'] } });
    expect(said(asked)).toEqual(['conflict a #9']);
  });

  it('starts a query with `from` only on a link that matched `from` the last time it was seen', () => {
    const reopened = watching('reopened', 'pr.state:open', 'pr.state:closed');
    const sessions = [linking('a', 7)];
    expect(said(after(sessions, [reopened], { states: { 7: ['closed'] } }, { states: { 7: ['open'] } }))).toEqual(['reopened a #7']);
    expect(said(after(sessions, [reopened], { states: { 7: ['draft'] } }, { states: { 7: ['open'] } }))).toEqual([]);
  });

  it('starts again while it matches for a token not seen, and not for one going, or where either look does not know them', () => {
    const asked = watching('asked', 'pr.state:changes-requested');
    const sessions = [linking('a', 7)];
    const asking = (...ids: string[]): Github => ({ states: { 7: ['open', 'changes-requested'] }, asking: { 7: ids } });
    const unknown: Github = { states: { 7: ['open', 'changes-requested'] }, asking: { 7: null } };
    expect(said(after(sessions, [asked], asking('PRR_a'), asking('PRR_a', 'PRR_b')))).toEqual(['asked a #7']);
    expect(said(after(sessions, [asked], asking('PRR_a', 'PRR_b'), asking('PRR_b')))).toEqual([]);
    expect(said(after(sessions, [asked], unknown, asking('PRR_a')))).toEqual([]);
    expect(said(after(sessions, [asked], asking('PRR_a'), unknown, asking('PRR_a', 'PRR_b')))).toEqual([]);
  });

  it('forgets a link while a value its query reads cannot be told, so it coming to be known starts nothing', () => {
    const commits = watching('commits', 'pr.state:new-commits');
    const sessions = [linking('a', 7)];
    const untold: Github = { states: { 7: ['open'] }, untold: { 7: ['new-commits'] } };
    const forgotten = after(sessions, [commits], { states: { 7: ['open'] } }, untold);
    expect(forgotten.seen.commits.pairs).toEqual({});
    expect(said(after(sessions, [commits], { states: { 7: ['open'] } }, untold, { states: { 7: ['open', 'new-commits'] } }))).toEqual([]);
  });

  it('goes by what was seen of a link in another session for a session that came to link it since', () => {
    const before = look([linking('a', 7)], [conflict], { states: { 7: ['open'] } }, {}).seen;
    expect(said(look([linking('a', 7), linking('b', 7)], [conflict], { states: { 7: ['open', 'conflict'] } }, before))).toEqual(['conflict a #7', 'conflict b #7']);
  });

  it('keeps what was seen of a link while its kind or its own state is not known, and starts nothing for it', () => {
    const sessions = [linking('a', 7)];
    const before = look(sessions, [conflict], { states: { 7: ['open'] } }, {}).seen;
    const unknownKind = look(sessions, [conflict], { states: { 7: ['open', 'conflict'] } }, before, false);
    expect({ said: said(unknownKind), seen: unknownKind.seen }).toEqual({ said: [], seen: before });
    const unknownLink = look(sessions, [conflict], { states: {} }, before);
    expect({ said: said(unknownLink), seen: unknownLink.seen }).toEqual({ said: [], seen: before });
  });

  it('records a query whose text changed since it was seen anew, starting nothing', () => {
    const sessions = [linking('a', 7)];
    const before = look(sessions, [conflict], { states: { 7: ['open'] } }, {}).seen;
    expect(said(look(sessions, [watching('conflict', 'pr.state:conflict -pr.state:draft')], { states: { 7: ['open', 'conflict'] } }, before))).toEqual([]);
  });
});

describe('what matches now', () => {
  it('names every link a query matches with every value it reads known, and none for a query with `from` or a kind not known', () => {
    const input = {
      sessions: [linking('a', 7, 9, 11)],
      sessionKey: (s: SessionSummary) => s.id,
      watched: [watching('conflict', 'pr.state:conflict'), watching('reopened', 'pr.state:open', 'pr.state:closed')],
      fields,
      facts: factsOf({ states: { 7: ['open', 'conflict'], 9: ['open'], 11: ['open', 'conflict'] }, untold: { 11: ['conflict'] } }),
    };
    expect(matchingNow({ ...input, known: () => true }).map((c) => `${c.watched} ${c.session} ${c.link.label}`)).toEqual(['conflict a #7']);
    expect(matchingNow({ ...input, known: () => false })).toEqual([]);
  });
});

describe('whether a query holds of one link', () => {
  it('reads that link alone, and is not known while a value it reads cannot be told', () => {
    const both = linking('a', 7, 9);
    const known = factsOf({ states: { 7: ['open', 'conflict'], 9: ['open'] }, untold: { 9: ['new-commits'] } });
    const [seven, nine] = known.links(both);
    expect(holdsOfLink(both, seven, parsed('pr.state:conflict'), fields, known)).toBe(true);
    expect(holdsOfLink(both, nine, parsed('pr.state:conflict'), fields, known)).toBe(false);
    expect(holdsOfLink(both, nine, parsed('pr.state:new-commits'), fields, known)).toBeNull();
  });
});

describe('what was seen, read back', () => {
  it('keeps every query and pair that reads, and drops one that does not, so it is seen anew', () => {
    expect(matchSeenOf(null)).toBeNull();
    expect(matchSeenOf([])).toBeNull();
    expect(
      matchSeenOf({
        conflict: { query: 'pr.state:conflict\n', pairs: { 'a\nacme/app#7': { m: true, t: ['PRR_a'] }, 'b\nacme/app#7': { m: 'yes' }, 'c\nacme/app#7': { m: false, f: 1 } } },
        broken: { pairs: {} },
      }),
    ).toEqual({ conflict: { query: 'pr.state:conflict\n', pairs: { 'a\nacme/app#7': { m: true, t: ['PRR_a'] } } } });
  });
});
