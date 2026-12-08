import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { registerAppKinds } from '../../../../src/kinds';
import { registerAppReadings } from '../../../../src/kinds/window';
import { indexPluginLinks } from '../../../../src/renderer/links/plugin-index';
import { store } from '../../../../src/renderer/state/app';
import { linksChangeMarks, type MarkingView } from '../../../../src/renderer/status/links-marking';
import type { KindManifest, KnownLink } from '../../../../src/shared/plugins/contract';
import type { StoredLink } from '../../../../src/shared/plugins/stored-link';
import type { MatchSeen } from '../../../../src/shared/query/match-changes';
import { markedWithHistory, resolvedNeedsYou, type NeedsYouMarks } from '../../../../src/shared/status/session-marks';
import type { NeedsYouRegistry, NeedsYouType } from '../../../../src/shared/status/needs-you';
import type { NeedsYou, SessionSummary } from '../../../../src/shared/types';
import { bundledNeedsYou } from '../../../renderer/support/needs-you';
import { artifactKinds, kindManifest, pluginReport } from '../../../plugins';
import { session } from '../fixtures';

/**
 * What a change to a plugin's links, or to what it knows of them, does to the needs-you marks, told as scenarios: a plugin's kind `ticket` and its type `ticket.blocked`, then what the plugin says in turn, then the reasons that stand.
 */

const ticket: KindManifest = kindManifest('ticket', {
  one: 'ticket',
  fields: [{ name: 'state', words: 'its state', values: ['open', 'blocked'].map((value) => ({ value, words: value, tokens: false })) }],
});
const BLOCKED: NeedsYouType = { id: 'ticket.blocked', label: 'Ticket blocked', category: 'back-to-work', enabled: true, of: 'ticket', when: 'ticket.state:blocked', from: null, roles: null, settles: 'stops-matching', says: 'blocked' };
const registry: NeedsYouRegistry = { ...bundledNeedsYou(), types: [...bundledNeedsYou().types, BLOCKED] };

beforeAll(() => {
  registerAppKinds([...artifactKinds, ticket]);
  registerAppReadings([...artifactKinds, ticket]);
});
afterAll(() => {
  registerAppKinds(artifactKinds);
  registerAppReadings(artifactKinds);
});

/** What the types last saw, and the marks. */
interface World {
  sessions: SessionSummary[];
  open: string[];
  matchSeen: MatchSeen | null;
  marks: NeedsYouMarks;
  at: number;
}

const link = (key: string): StoredLink => ({ kind: 'ticket', key, label: key, details: [], muted: false, opens: { url: `https://t/${key}` }, role: null, settled: null });
const a = session({ id: 'a' });
const b = session({ id: 'b' });

/** The store with the plugin saying `states` of T-1, which both sessions link, or that it cannot tell. */
function viewOf(w: World, states: string[] | null, problem: string | null = null): MarkingView {
  const known: Record<string, KnownLink> = states === null ? {} : { 'T-1': { facts: { state: states } } };
  return {
    ...store.get(),
    sessions: w.sessions,
    finished: new Map(),
    needsYou: new Map(Object.entries(w.marks.needsYou)),
    needsYouTypes: registry,
    pluginKinds: [ticket],
    pluginLinks: indexPluginLinks([pluginReport('tickets', [ticket], { a: [link('T-1')], b: [link('T-1')] }, { known: { ticket: known }, problem })]),
  };
}

/** The world after the plugin says `states` of T-1, carried out as the window carries it out: settle, keep what is seen, mark, and on a first look mark only the sessions with a tab. */
function said(before: World, states: string[] | null, problem: string | null = null): World {
  const at = before.at + 1000;
  const done = linksChangeMarks({ matchSeen: before.matchSeen, view: viewOf(before, states, problem), at });
  let marks = resolvedNeedsYou(before.marks, done.resolved, at);
  for (const mark of done.marks) marks = markedWithHistory(marks, mark.ids, mark.reasons, at);
  for (const mark of done.firstRun) marks = markedWithHistory(marks, mark.ids.filter((id) => before.open.includes(id)), mark.reasons, at);
  return { ...before, matchSeen: done.matchSeen ?? before.matchSeen, marks, at };
}

const start = (matchSeen: MatchSeen | null = {}): World => ({ sessions: [a, b], open: ['a'], matchSeen, marks: { needsYou: {}, needsYouHistory: {} }, at: 1000 });
const standing = (w: World): Record<string, NeedsYou[]> => w.marks.needsYou;

describe("what a plugin's links mark", () => {
  it('marks on its first look only the sessions with a tab, for what their link already needs them for, by its link', () => {
    expect(standing(said(start(), ['blocked']))).toEqual({ a: [{ type: 'ticket.blocked', at: 2000, link: { kind: 'ticket', key: 'T-1' } }] });
  });

  it('marks every unfinished session linking it once its link starts to match, and settles the reason once it stops', () => {
    const w = said(said(start(), ['open']), ['blocked']);
    expect(Object.keys(standing(w))).toEqual(['a', 'b']);
    expect(standing(said(w, ['open']))).toEqual({});
  });

  it('looks for the first time only once the plugin can tell, so a first look waits out a problem', () => {
    const waited = said(start(), ['blocked'], 'the tracker did not answer');
    expect(standing(waited)).toEqual({});
    expect(standing(said(waited, ['blocked']))).toEqual({ a: [{ type: 'ticket.blocked', at: 3000, link: { kind: 'ticket', key: 'T-1' } }] });
  });

  it('keeps what the types of a kind not looked at now saw as they were, as of a plugin switched off', () => {
    const prSeen: MatchSeen = { 'pr.merged': { query: 'pr.state:merged\n', pairs: { 'x\ngithub.com/acme/app#7': { m: true } } } };
    expect(said(start(prSeen), ['open']).matchSeen?.['pr.merged']).toEqual(prSeen['pr.merged']);
  });
});
