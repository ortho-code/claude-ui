import { describe, it, expect } from 'vitest';
import { coreFields } from '../../../../src/shared/query/fields';
import type { PrState } from '../../../../src/shared/query/facts';
import { matchChanges, matchingNow, pairKey, type MatchSeen, type Watched } from '../../../../src/shared/query/match-changes';
import { parseQuery } from '../../../../src/shared/query/parse';
import type { SessionSummary } from '../../../../src/shared/types';
import { bundledNeedsYou } from '../../../renderer/support/needs-you';
import { session } from '../../renderer/fixtures';
import { facts } from './facts';

const fields = coreFields(bundledNeedsYou());

const pr = (number: number): SessionSummary['prs'][number] => ({ repository: 'acme/app', number, url: `https://github.com/acme/app/pull/${number}` });

/** A session linking the PRs numbered. */
const linking = (id: string, ...numbers: number[]): SessionSummary => session({ id, prs: numbers.map(pr) });

/** A query watched per PR. */
function watching(id: string, when: string, from: string | null = null): Watched {
  const parsed = (text: string) => {
    const query = parseQuery(text, fields.fields);
    expect(query.problems).toEqual([]);
    return query;
  };
  return { id, of: 'pr', when: parsed(when), from: from === null ? null : parsed(from), text: [when, from].join('\n') };
}

/** What GitHub says of each PR, by number: its states, and the reviews asking for changes where given. */
interface Github {
  states: Record<number, PrState[]>;
  asking?: Record<number, string[] | null>;
}

/** One look at `sessions` with GitHub saying `github`, from what was `seen`. */
function look(sessions: SessionSummary[], watched: Watched[], github: Github, seen: MatchSeen, known = true) {
  return matchChanges({
    sessions,
    sessionKey: (s) => s.id,
    watched,
    fields,
    facts: facts({ github: { states: (each) => new Set(github.states[each.number] ?? []), reviewsAsking: (each) => github.asking?.[each.number] ?? null } }),
    known: () => known,
    seen,
  });
}

/** What started and stopped, as `watched session #number`. */
const said = (result: ReturnType<typeof look>) => ({
  started: result.started.map((c) => `${c.watched} ${c.session} ${c.link.label}`),
  stopped: result.stopped.map((c) => `${c.watched} ${c.session} ${c.link.label}`),
});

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

const NOTHING = { started: [], stopped: [] };

describe('what started or stopped matching', () => {
  const conflict = watching('conflict', 'pr.state:conflict');

  it('records a link seen for the first time and starts nothing, whatever it matches', () => {
    const first = look([linking('a', 7)], [conflict], { states: { 7: ['open', 'conflict'] } }, {});
    expect(said(first)).toEqual(NOTHING);
    expect(first.seen.conflict.pairs[pairKey('a', 'acme/app#7')]).toEqual({ m: true, t: [] });
  });

  it('starts a link that comes to match, says nothing while it goes on matching, and stops it once it no longer does', () => {
    const sessions = [linking('a', 7)];
    expect(said(after(sessions, [conflict], { states: { 7: ['open'] } }, { states: { 7: ['open', 'conflict'] } }))).toEqual({ started: ['conflict a #7'], stopped: [] });
    expect(said(after(sessions, [conflict], { states: { 7: ['open', 'conflict'] } }, { states: { 7: ['open', 'conflict', 'draft'] } }))).toEqual(NOTHING);
    expect(said(after(sessions, [conflict], { states: { 7: ['open', 'conflict'] } }, { states: { 7: ['open'] } }))).toEqual({ started: [], stopped: ['conflict a #7'] });
  });

  it('looks at each link on its own, so a second PR coming to match starts while the first matches already', () => {
    const asked = after([linking('a', 7, 9)], [conflict], { states: { 7: ['open', 'conflict'], 9: ['open'] } }, { states: { 7: ['open', 'conflict'], 9: ['open', 'conflict'] } });
    expect(said(asked)).toEqual({ started: ['conflict a #9'], stopped: [] });
  });

  it('starts a query with `from` only on a link that matched `from` the last time it was seen', () => {
    const reopened = watching('reopened', 'pr.state:open', 'pr.state:closed');
    const sessions = [linking('a', 7)];
    expect(said(after(sessions, [reopened], { states: { 7: ['closed'] } }, { states: { 7: ['open'] } }))).toEqual({ started: ['reopened a #7'], stopped: [] });
    expect(said(after(sessions, [reopened], { states: { 7: ['draft'] } }, { states: { 7: ['open'] } }))).toEqual(NOTHING);
  });

  it('starts again while it matches for a token not seen, and not for one going, or where either look does not know them', () => {
    const asked = watching('asked', 'pr.state:changes-requested');
    const sessions = [linking('a', 7)];
    const asking = (...ids: string[]): Github => ({ states: { 7: ['open', 'changes-requested'] }, asking: { 7: ids } });
    const unknown: Github = { states: { 7: ['open', 'changes-requested'] }, asking: { 7: null } };
    expect(said(after(sessions, [asked], asking('PRR_a'), asking('PRR_a', 'PRR_b')))).toEqual({ started: ['asked a #7'], stopped: [] });
    expect(said(after(sessions, [asked], asking('PRR_a', 'PRR_b'), asking('PRR_b')))).toEqual(NOTHING);
    expect(said(after(sessions, [asked], unknown, asking('PRR_a')))).toEqual(NOTHING);
    expect(said(after(sessions, [asked], asking('PRR_a'), unknown, asking('PRR_a', 'PRR_b')))).toEqual(NOTHING);
  });

  it('keeps what was seen of a link while its kind or its own state is not known, and starts nothing for it', () => {
    const sessions = [linking('a', 7)];
    const before = look(sessions, [conflict], { states: { 7: ['open'] } }, {}).seen;
    const unknownKind = look(sessions, [conflict], { states: { 7: ['open', 'conflict'] } }, before, false);
    expect({ ...said(unknownKind), seen: unknownKind.seen }).toEqual({ ...NOTHING, seen: before });
    const unknownLink = look(sessions, [conflict], { states: {} }, before);
    expect({ ...said(unknownLink), seen: unknownLink.seen }).toEqual({ ...NOTHING, seen: before });
  });

  it('records a query whose text changed since it was seen anew, starting nothing', () => {
    const sessions = [linking('a', 7)];
    const before = look(sessions, [conflict], { states: { 7: ['open'] } }, {}).seen;
    const changed = { ...watching('conflict', 'pr.state:conflict -pr.state:draft') };
    expect(said(look(sessions, [changed], { states: { 7: ['open', 'conflict'] } }, before))).toEqual(NOTHING);
  });
});

describe('what matches now', () => {
  it('names every link a query matches, and none for a query with `from` or a kind not known', () => {
    const input = {
      sessions: [linking('a', 7, 9)],
      sessionKey: (s: SessionSummary) => s.id,
      watched: [watching('conflict', 'pr.state:conflict'), watching('reopened', 'pr.state:open', 'pr.state:closed')],
      fields,
      facts: facts({ github: { states: (each) => new Set<PrState>(each.number === 7 ? ['open', 'conflict'] : ['open']) } }),
    };
    expect(matchingNow({ ...input, known: () => true }).map((c) => `${c.watched} ${c.session} ${c.link.label}`)).toEqual(['conflict a #7']);
    expect(matchingNow({ ...input, known: () => false })).toEqual([]);
  });
});
