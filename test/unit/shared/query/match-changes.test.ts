import { describe, it, expect } from 'vitest';
import { coreFields } from '../../../../src/shared/query/fields';
import { holdsOfLink, matchChanges, matchingNow, matchSeenOf, pairKey, type MatchSeen, type Watched } from '../../../../src/shared/query/match-changes';
import { parseQuery, type Query } from '../../../../src/shared/query/parse';
import type { SessionSummary } from '../../../../src/shared/types';
import { ticketsNeedsYou } from '../../../tickets';
import { session } from '../../renderer/fixtures';
import { TICKET, ticketsReport } from '../../../tickets';
import { facts } from './facts';

const fields = coreFields(ticketsNeedsYou());

/** The tickets each session made here links, by number: what the tickets plugin prints of it. */
const linkedNumbers = new Map<string, number[]>();

/** A session linking the tickets numbered. */
const linking = (id: string, ...numbers: number[]): SessionSummary => {
  linkedNumbers.set(id, numbers);
  return session({ id });
};

const parsed = (text: string): Query => {
  const query = parseQuery(text, fields.fields);
  expect(query.problems).toEqual([]);
  return query;
};

/** A query watched per ticket. */
const watching = (id: string, when: string, from: string | null = null): Watched => ({ id, of: TICKET, when: parsed(when), from: from === null ? null : parsed(from), text: [when, from].join('\n') });

/** What the plugin tells of each ticket, by number: its states, the comments where given, and the states it cannot tell. */
interface Told {
  states: Record<number, string[]>;
  comments?: Record<number, string[] | null>;
  untold?: Record<number, string[]>;
}

/** The facts of a run telling `told`, as the tickets plugin tells them of each session's tickets; commented with the comments as its tokens, none known where not given. */
const factsOf = (told: Told) =>
  facts({
    plugins: [
      ticketsReport(
        Object.fromEntries(
          [...linkedNumbers].map(([id, numbers]) => [
            id,
            numbers.map((n) => ({
              n,
              state: (told.states[n] ?? []).map((state) => (state === 'commented' ? { value: state, tokens: told.comments?.[n] ?? null } : state)),
              ...(told.untold?.[n] === undefined ? {} : { untold: told.untold[n] }),
            })),
          ]),
        ),
      ),
    ],
  });

/** One look at `sessions` with the plugin telling `told`, from what was `seen`. */
function look(sessions: SessionSummary[], watched: Watched[], told: Told, seen: MatchSeen, known = true) {
  return matchChanges({ sessions, sessionKey: (s) => s.id, watched, fields, facts: factsOf(told), known: () => known, seen });
}

/** What started, as `watched session T-number`. */
const said = (result: ReturnType<typeof look>): string[] => result.started.map((c) => `${c.watched} ${c.session} ${c.link.label}`);

/** The looks in turn, each from what the one before saw, and what the last one said. */
function after(sessions: SessionSummary[], watched: Watched[], ...looks: Told[]) {
  let seen: MatchSeen = {};
  let last = look(sessions, watched, looks[0], seen);
  for (const told of looks) {
    last = look(sessions, watched, told, seen);
    seen = last.seen;
  }
  return last;
}

describe('what started matching', () => {
  const blocked = watching('blocked', 'acme/tickets/ticket.state:blocked');

  it('records a link seen for the first time and starts nothing, whatever it matches', () => {
    const first = look([linking('a', 7)], [blocked], { states: { 7: ['open', 'blocked'] } }, {});
    expect(said(first)).toEqual([]);
    expect(first.seen.blocked.pairs[pairKey('a', 'T-7')]).toEqual({ m: true, t: [] });
  });

  it('starts a link that comes to match, and says nothing while it goes on matching or once it no longer does', () => {
    const sessions = [linking('a', 7)];
    expect(said(after(sessions, [blocked], { states: { 7: ['open'] } }, { states: { 7: ['open', 'blocked'] } }))).toEqual(['blocked a T-7']);
    expect(said(after(sessions, [blocked], { states: { 7: ['open', 'blocked'] } }, { states: { 7: ['open', 'blocked', 'stale'] } }))).toEqual([]);
    expect(said(after(sessions, [blocked], { states: { 7: ['open', 'blocked'] } }, { states: { 7: ['open'] } }))).toEqual([]);
  });

  it('looks at each link on its own, so a second ticket coming to match starts while the first matches already', () => {
    const both = after([linking('a', 7, 9)], [blocked], { states: { 7: ['open', 'blocked'], 9: ['open'] } }, { states: { 7: ['open', 'blocked'], 9: ['open', 'blocked'] } });
    expect(said(both)).toEqual(['blocked a T-9']);
  });

  it('starts a query with `from` only on a link that matched `from` the last time it was seen', () => {
    const reopened = watching('reopened', 'acme/tickets/ticket.state:open', 'acme/tickets/ticket.state:done');
    const sessions = [linking('a', 7)];
    expect(said(after(sessions, [reopened], { states: { 7: ['done'] } }, { states: { 7: ['open'] } }))).toEqual(['reopened a T-7']);
    expect(said(after(sessions, [reopened], { states: { 7: ['stale'] } }, { states: { 7: ['open'] } }))).toEqual([]);
  });

  it('starts again while it matches for a token not seen, and not for one going, or where either look does not know them', () => {
    const commented = watching('commented', 'acme/tickets/ticket.state:commented');
    const sessions = [linking('a', 7)];
    const commenting = (...ids: string[]): Told => ({ states: { 7: ['open', 'commented'] }, comments: { 7: ids } });
    const unknown: Told = { states: { 7: ['open', 'commented'] }, comments: { 7: null } };
    expect(said(after(sessions, [commented], commenting('c1'), commenting('c1', 'c2')))).toEqual(['commented a T-7']);
    expect(said(after(sessions, [commented], commenting('c1', 'c2'), commenting('c2')))).toEqual([]);
    expect(said(after(sessions, [commented], unknown, commenting('c1')))).toEqual([]);
    expect(said(after(sessions, [commented], commenting('c1'), unknown, commenting('c1', 'c2')))).toEqual([]);
  });

  it('forgets a link while a value its query reads cannot be told, so it coming to be known starts nothing', () => {
    const review = watching('review', 'acme/tickets/ticket.state:review');
    const sessions = [linking('a', 7)];
    const untold: Told = { states: { 7: ['open'] }, untold: { 7: ['review'] } };
    const forgotten = after(sessions, [review], { states: { 7: ['open'] } }, untold);
    expect(forgotten.seen.review.pairs).toEqual({});
    expect(said(after(sessions, [review], { states: { 7: ['open'] } }, untold, { states: { 7: ['open', 'review'] } }))).toEqual([]);
  });

  it('goes by what was seen of a link in another session for a session that came to link it since', () => {
    const before = look([linking('a', 7)], [blocked], { states: { 7: ['open'] } }, {}).seen;
    expect(said(look([linking('a', 7), linking('b', 7)], [blocked], { states: { 7: ['open', 'blocked'] } }, before))).toEqual(['blocked a T-7', 'blocked b T-7']);
  });

  it('keeps what was seen of a link while its kind or its own state is not known, and starts nothing for it', () => {
    const sessions = [linking('a', 7)];
    const before = look(sessions, [blocked], { states: { 7: ['open'] } }, {}).seen;
    const unknownKind = look(sessions, [blocked], { states: { 7: ['open', 'blocked'] } }, before, false);
    expect({ said: said(unknownKind), seen: unknownKind.seen }).toEqual({ said: [], seen: before });
    const unknownLink = look(sessions, [blocked], { states: {} }, before);
    expect({ said: said(unknownLink), seen: unknownLink.seen }).toEqual({ said: [], seen: before });
  });

  it('records a query whose text changed since it was seen anew, starting nothing', () => {
    const sessions = [linking('a', 7)];
    const before = look(sessions, [blocked], { states: { 7: ['open'] } }, {}).seen;
    expect(said(look(sessions, [watching('blocked', 'acme/tickets/ticket.state:blocked -acme/tickets/ticket.state:stale')], { states: { 7: ['open', 'blocked'] } }, before))).toEqual([]);
  });
});

describe('what matches now', () => {
  it('names every link a query matches with every value it reads known, and none for a query with `from` or a kind not known', () => {
    const input = {
      sessions: [linking('a', 7, 9, 11)],
      sessionKey: (s: SessionSummary) => s.id,
      watched: [watching('blocked', 'acme/tickets/ticket.state:blocked'), watching('reopened', 'acme/tickets/ticket.state:open', 'acme/tickets/ticket.state:done')],
      fields,
      facts: factsOf({ states: { 7: ['open', 'blocked'], 9: ['open'], 11: ['open', 'blocked'] }, untold: { 11: ['blocked'] } }),
    };
    expect(matchingNow({ ...input, known: () => true }).map((c) => `${c.watched} ${c.session} ${c.link.label}`)).toEqual(['blocked a T-7']);
    expect(matchingNow({ ...input, known: () => false })).toEqual([]);
  });
});

describe('whether a query holds of one link', () => {
  it('reads that link alone, and is not known while a value it reads cannot be told', () => {
    const both = linking('a', 7, 9);
    const known = factsOf({ states: { 7: ['open', 'blocked'], 9: ['open'] }, untold: { 9: ['review'] } });
    const [seven, nine] = known.links(both);
    expect(holdsOfLink(both, seven, parsed('acme/tickets/ticket.state:blocked'), fields, known)).toBe(true);
    expect(holdsOfLink(both, nine, parsed('acme/tickets/ticket.state:blocked'), fields, known)).toBe(false);
    expect(holdsOfLink(both, nine, parsed('acme/tickets/ticket.state:review'), fields, known)).toBeNull();
  });
});

describe('what was seen, read back', () => {
  it('keeps every query and pair that reads, and drops one that does not, so it is seen anew', () => {
    expect(matchSeenOf(null)).toBeNull();
    expect(matchSeenOf([])).toBeNull();
    expect(
      matchSeenOf({
        conflict: { query: 'acme/tickets/ticket.state:blocked\n', pairs: { 'a\nT-7': { m: true, t: ['c1'] }, 'b\nT-7': { m: 'yes' }, 'c\nT-7': { m: false, f: 1 } } },
        broken: { pairs: {} },
      }),
    ).toEqual({ conflict: { query: 'acme/tickets/ticket.state:blocked\n', pairs: { 'a\nT-7': { m: true, t: ['c1'] } } } });
  });
});
