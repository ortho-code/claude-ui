import { describe, expect, it } from 'vitest';
import type { QueryFacts } from '../../../../src/shared/query/facts';
import { coreFields } from '../../../../src/shared/query/fields';
import type { SessionSummary } from '../../../../src/shared/types';
import { sectionsOf, type SectionedView } from '../../../../src/renderer/rules/sectioned-view';
import { prsReports, type TestPr } from '../../../plugins';
import { ASK_OFF, notesOf } from './notes';
import { bundledView } from '../../../renderer/support/views';
import { bundledNeedsYou } from '../../../renderer/support/needs-you';
import { ago, facts, NOW, only } from '../../shared/query/facts';
import { session as fixture } from '../fixtures';

// The Review view as the app ships it (`bundled/views/review.jsonc`): which sessions each of its sections holds, and in what order.
const DAY = 86_400_000;
const fields = coreFields(bundledNeedsYou());
const REVIEW = bundledView('review') as SectionedView;

const STATES: Record<number, string[]> = { 1: ['merged'], 2: ['closed'], 3: ['open'] };

/** Each session's PRs, by number, as the github plugin tells of them, merged and closed ones settled. */
const linkedPrs = new Map<string, TestPr[]>();

function session(id: string, days: number, prs: number[] = []): SessionSummary {
  linkedPrs.set(id, prs.map((n) => ({ n, state: STATES[n], settled: !STATES[n].includes('open') })));
  return fixture({ id, title: id, lastActivity: ago(days) });
}

const known = (over: Partial<QueryFacts> = {}): QueryFacts => facts({ plugins: prsReports(Object.fromEntries(linkedPrs)), ...over });
const ready = notesOf(prsReports({ ready: [{ n: 1, state: ['merged'], settled: true }] }));

const sections = (sessions: SessionSummary[], over: Partial<QueryFacts> = {}): ReturnType<typeof sectionsOf> => sectionsOf(REVIEW, sessions, fields, known(over), ready);
const ids = (shown: ReturnType<typeof sectionsOf>): string[][] => shown.map((section) => section.rows.map((row) => row.id));

describe('the sections', () => {
  const readyRow = session('ready', 2, [1]);
  const old = session('old', 40);
  const both = session('both', 50, [1, 2]);
  const fresh = session('fresh', 3);

  it('hold the ready and the untouched, oldest first, one in both shown once under Ready to finish', () => {
    const shown = sections([fresh, readyRow, old, both]);
    expect(shown.map((section) => section.name)).toEqual(['Ready to finish', 'Untouched 30+ days']);
    expect(ids(shown)).toEqual([['both', 'ready'], ['old']]);
  });

  it('leave out a session with a tab, finished, set aside, or kept within its days, from both sections', () => {
    expect(ids(sections([readyRow, old], { tabbed: only('ready'), setAside: (s) => (s.id === 'old' ? { due: null, at: 1 } : undefined) }))).toEqual([[], []]);
    expect(ids(sections([readyRow, old], { kept: () => NOW - DAY }))).toEqual([[], []]);
    expect(ids(sections([readyRow, old], { finished: only('ready', 'old') }))).toEqual([[], []]);
  });

  it('count their days in whole days from midnight: a session untouched 30 days to the hour joins tomorrow, and Keep 30 days ago to the hour still holds', () => {
    expect(ids(sections([session('edge', 30), session('past', 31)]))).toEqual([[], ['past']]);
    expect(ids(sections([old], { kept: () => NOW - 30 * DAY }))).toEqual([[], []]);
    expect(ids(sections([old], { kept: () => NOW - 31 * DAY }))).toEqual([[], ['old']]);
  });
});

describe("the sections' lines", () => {
  it('Ready to finish says why it cannot answer, as any section reading what GitHub says, and Untouched says nothing', () => {
    const shown = sectionsOf(REVIEW, [session('a', 40, [1])], fields, known(), notesOf(prsReports({ a: [{ n: 1 }] }, ASK_OFF)));
    expect(shown.map((set) => set.note)).toEqual([ASK_OFF, null]);
  });
});
