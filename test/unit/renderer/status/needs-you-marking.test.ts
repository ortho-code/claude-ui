import { describe, it, expect } from 'vitest';

import { approvalsOf, knownOf } from '../../../../bundled/plugins/claude-ui/github/known';
import { withKnownConflict, type OpenStatus, type Status } from '../../../../bundled/plugins/claude-ui/github/status';
import { indexPluginLinks } from '../../../../src/renderer/links/plugin-index';
import { store } from '../../../../src/renderer/state/app';
import { linksChangeMarks, type MarkingView } from '../../../../src/renderer/status/links-marking';
import type { KnownLink } from '../../../../src/shared/plugins/contract';
import type { MatchSeen } from '../../../../src/shared/query/match-changes';
import { isLinkReason, withChanges, type NeedsYouChange, type NeedsYouRegistry } from '../../../../src/shared/status/needs-you';
import { markedWithHistory, resolvedNeedsYou, type NeedsYouMarks } from '../../../../src/shared/status/session-marks';
import type { NeedsYou, SessionSummary } from '../../../../src/shared/types';
import { pluginReport, prKeyOf, pullRequestsManifest, storedPr } from '../../../plugins';
import { bundledNeedsYou } from '../../../renderer/support/needs-you';
import { session } from '../fixtures';

/**
 * What the github plugin's answers from GitHub do to the needs-you marks, told as scenarios: sessions, then answers in turn, then the reasons that stand and what each session's history says.
 * The driver below is the one part that knows how the marking is reached: the plugin's own reading of an answer (`knownOf`, `withKnownConflict`), and the window's marking of what it tells (`linksChangeMarks`); the scenarios say only what a person would see.
 */

/** Everything the scenarios can vary about the world an answer lands in. */
interface Setting {
  sessions: SessionSummary[];
  finished?: string[];
  /** The sessions with a tab, as main says them on a kind's first look. */
  open?: string[];
  setAside?: string[];
  registry?: NeedsYouRegistry;
  /** The approvals each repository needs, as the plugin's `approvals` option gives them. */
  approvals?: Record<string, number>;
}

/** What the plugin last saw of the PR and told of it, what the types last saw, and the marks with their history. */
interface World {
  setting: Setting;
  seen: Status | null;
  known: KnownLink | null;
  matchSeen: MatchSeen | null;
  marks: NeedsYouMarks;
  at: number;
}

const PR7 = { repository: 'acme/app', number: 7, url: 'https://github.com/acme/app/pull/7' };

/** An open PR of yours waiting on a review: not a draft, its checks passed, no conflict, nothing about your review. */
function open(overrides: Partial<OpenStatus> = {}): Status {
  return { state: 'open', role: 'own', draft: false, review: 'review-required', checks: 'passed', conflict: false, approvals: 0, newCommits: false, reviewAsked: false, changesRequested: [], ...overrides };
}

const MERGED: Status = { state: 'merged', role: 'own' };
const CLOSED: Status = { state: 'closed', role: 'own' };

/** A session linking PR #7. */
const linking7 = (id: string): SessionSummary => session({ id });

/** The shipped types with `changes` applied by id, as `needsYou` in settings.json does. */
function typesWith(changes: Record<string, NeedsYouChange>): NeedsYouRegistry {
  const { registry, problems } = withChanges(bundledNeedsYou(), changes);
  if (problems.length > 0) throw new Error(problems.join('\n'));
  return registry;
}

/** A world in which the types have looked before, but the plugin has not yet told of the PR the sessions link. */
const world = (setting: Setting): World => ({ setting, seen: null, known: null, matchSeen: {}, marks: { needsYou: {}, needsYouHistory: {} }, at: 1000 });

/** The first launch ever: the types never looked. */
const firstLaunch = (setting: Setting): World => ({ ...world(setting), matchSeen: null });

/** The store as the window holds it once the plugin told of #7: the sessions, the marks, the types, and the two PR plugins' reports. */
function viewOf(w: World, known: KnownLink | null, problem: string | null): MarkingView {
  const { setting } = w;
  const github = pluginReport('claude-ui/github', [], Object.fromEntries(setting.sessions.map((each) => [each.id, [storedPr({ n: 7 })]])), { problem, known: known === null ? {} : { pr: { [prKeyOf({ n: 7 })]: known } } });
  const kinds = pullRequestsManifest.links.kinds;
  return {
    ...store.get(),
    sessions: setting.sessions,
    finished: new Map((setting.finished ?? []).map((id) => [id, 1])),
    needsYou: new Map(Object.entries(w.marks.needsYou)),
    needsYouTypes: setting.registry ?? bundledNeedsYou(),
    pluginKinds: kinds,
    pluginLinks: indexPluginLinks([pluginReport('claude-ui/pull-requests', kinds, {}), github]),
  };
}

/** The world after GitHub answered `status` for #7, or the plugin could not ask with `problem`, its last word kept, carried out as the window carries it out: settle, keep what is seen, mark. */
function answered(before: World, status: Status, problem: string | null = null): World {
  const { setting } = before;
  const at = before.at + 1000;
  const seen = problem === null ? withKnownConflict(status, before.seen ?? undefined) : before.seen;
  const approvals = approvalsOf(JSON.stringify(Object.entries(setting.approvals ?? {}).map(([repository, count]) => ({ repository, count }))));
  const known = problem === null && seen !== null ? knownOf(PR7, seen, approvals) : before.known;
  const done = linksChangeMarks({ matchSeen: before.matchSeen, view: viewOf(before, known, problem), at });
  let marks = resolvedNeedsYou(before.marks, done.resolved, at);
  const waiting = new Set([...(setting.open ?? []), ...(setting.setAside ?? [])]);
  for (const mark of done.marks) marks = markedWithHistory(marks, mark.ids, mark.reasons, at);
  for (const mark of done.firstRun) marks = markedWithHistory(marks, mark.ids.filter((id) => waiting.has(id)), mark.reasons, at);
  return { setting, seen, known, matchSeen: done.matchSeen ?? before.matchSeen, marks, at };
}

/** `world` after each of `statuses` in turn. */
const after = (start: World, ...statuses: Status[]): World => statuses.reduce((w, status) => answered(w, status), start);

/** The reasons each session has now, by type, in the order they stand. */
const standing = (w: World): Record<string, string[]> => Object.fromEntries(Object.entries(w.marks.needsYou).map(([id, reasons]) => [id, reasons.map((reason: NeedsYou) => reason.type)]));

/** What settled each session's reasons, newest first, as `type by`. */
const history = (w: World): Record<string, string[]> => Object.fromEntries(Object.entries(w.marks.needsYouHistory).map(([id, settled]) => [id, settled.map((entry) => `${entry.type} ${entry.by}`)]));

describe("what the github plugin's answer from GitHub marks", () => {
  it('marks every unfinished session that links the PR, and no finished one', () => {
    const w = after(world({ sessions: [linking7('a'), linking7('b'), linking7('c')], finished: ['c'] }), open(), open({ checks: 'failed' }));
    expect(standing(w)).toEqual({ a: ['pr.checks-failed'], b: ['pr.checks-failed'] });
  });

  it('marks nothing for a PR seen for the first time, whatever it holds, and marks its next change', () => {
    const start = world({ sessions: [linking7('a')] });
    expect(standing(after(start, MERGED))).toEqual({});
    expect(standing(after(start, open({ checks: 'failed' }), open({ checks: 'failed', conflict: true })))).toEqual({ a: ['pr.conflict'] });
  });

  it('marks on the first launch ever only the sessions with a tab or set aside, for what their PR already needs you for', () => {
    const w = after(firstLaunch({ sessions: [linking7('tab'), linking7('aside'), linking7('ended')], open: ['tab'], setAside: ['aside'] }), open({ checks: 'failed', review: 'changes-requested' }));
    expect(standing(w)).toEqual({ tab: ['pr.checks-failed', 'pr.changes-requested'], aside: ['pr.checks-failed', 'pr.changes-requested'] });
  });

  it('marks each change that needs you, several at once strongest first, and nothing for one that does not', () => {
    const start = world({ sessions: [linking7('a')] });
    expect(standing(after(start, open(), open({ draft: true, checks: 'running' })))).toEqual({});
    expect(standing(after(start, open(), open({ review: 'approved', approvals: 1, checks: 'failed' })))).toEqual({ a: ['pr.checks-failed', 'pr.approved'] });
    expect(standing(after(start, open(), MERGED))).toEqual({ a: ['pr.merged'] });
    expect(standing(after(start, open(), CLOSED))).toEqual({ a: ['pr.closed'] });
  });

  it('marks a type only for the roles it lists, and not at all once switched off', () => {
    const others = (role: 'own' | 'other'): Status => open({ role });
    expect(standing(after(world({ sessions: [linking7('a')] }), others('other'), open({ role: 'other', conflict: true })))).toEqual({});
    expect(standing(after(world({ sessions: [linking7('a')] }), others('own'), open({ conflict: true })))).toEqual({ a: ['pr.conflict'] });
    expect(standing(after(world({ sessions: [linking7('a')], registry: typesWith({ 'pr.conflict': { enabled: false } }) }), open(), open({ conflict: true })))).toEqual({});
    const reviewing = (review: 'review-required' | 'approved'): Status => open({ role: 'reviewing', review, approvals: review === 'approved' ? 1 : 0 });
    expect(standing(after(world({ sessions: [linking7('a')], registry: typesWith({ 'pr.approved': { roles: ['own', 'reviewing'] } }) }), reviewing('review-required'), reviewing('approved')))).toEqual({ a: ['pr.approved'] });
  });

  it('changes nothing for an answer GitHub could not give, and marks the change against what was seen before it once an answer comes', () => {
    const before = after(world({ sessions: [linking7('a')] }), open({ checks: 'failed' }));
    const failed = answered(answered(before, MERGED, 'gh was not found'), open(), 'gh was not found');
    expect({ standing: standing(failed), seen: failed.seen }).toEqual({ standing: {}, seen: before.seen });
    expect(standing(answered(failed, open({ checks: 'failed', conflict: true })))).toEqual({ a: ['pr.conflict'] });
  });

  it('marks a closed PR open again as reopened, with everything it holds then', () => {
    expect(standing(after(world({ sessions: [linking7('a')] }), CLOSED, open({ checks: 'failed' })))).toEqual({ a: ['pr.checks-failed', 'pr.reopened'] });
  });

  it('marks changes requested again for a new review asking for them, and not for one of two going', () => {
    const asking = (...ids: string[]): Status => open({ review: 'changes-requested', changesRequested: ids });
    const twice = after(world({ sessions: [linking7('a')] }), open(), asking('PRR_a'), asking('PRR_a', 'PRR_b'));
    expect(history(twice)).toEqual({ a: ['pr.changes-requested replaced'] });
    expect(standing(twice)).toEqual({ a: ['pr.changes-requested'] });
    expect(history(answered(twice, asking('PRR_b')))).toEqual(history(twice));
  });

  it('marks commits since your review once, and not again for a second push before your next review', () => {
    const reviewed = (newCommits: boolean): Status => open({ role: 'reviewing', newCommits });
    const w = after(world({ sessions: [linking7('a')] }), reviewed(false), reviewed(true), reviewed(true));
    expect({ standing: standing(w), history: history(w) }).toEqual({ standing: { a: ['pr.new-commits'] }, history: {} });
  });

  it('settles failing checks, a conflict and changes requested once GitHub stops saying them, and leaves an approval standing', () => {
    const start = after(world({ sessions: [linking7('a')] }), open());
    const each = (status: Status, then: Status): { standing: Record<string, string[]>; history: Record<string, string[]> } => {
      const w = after(start, status, then);
      return { standing: standing(w), history: history(w) };
    };
    expect(each(open({ checks: 'failed' }), open({ checks: 'running' }))).toEqual({ standing: {}, history: { a: ['pr.checks-failed resolved'] } });
    expect(each(open({ conflict: true }), open({ conflict: false }))).toEqual({ standing: {}, history: { a: ['pr.conflict resolved'] } });
    expect(each(open({ review: 'changes-requested' }), open())).toEqual({ standing: {}, history: { a: ['pr.changes-requested resolved'] } });
    expect(each(open({ review: 'approved', approvals: 1 }), open())).toEqual({ standing: { a: ['pr.approved'] }, history: {} });
  });

  it('replaces a standing reason with the PR’s next change, which settles it as replaced', () => {
    const w = after(world({ sessions: [linking7('a')] }), open(), open({ review: 'approved', approvals: 1 }), MERGED);
    expect({ standing: standing(w), history: history(w) }).toEqual({ standing: { a: ['pr.merged'] }, history: { a: ['pr.approved replaced'] } });
  });

  it('takes a conflict GitHub is still working out as what it was, so one that stays marks once', () => {
    const w = after(world({ sessions: [linking7('a')] }), open(), open({ conflict: true }), open({ conflict: null }), open({ conflict: true }));
    expect({ standing: standing(w), history: history(w) }).toEqual({ standing: { a: ['pr.conflict'] }, history: {} });
  });

  it('marks nothing for a field of your review coming to be known, and marks its next change', () => {
    const unknown = open({ role: 'reviewing', newCommits: null, reviewAsked: null, changesRequested: null });
    const known = after(world({ sessions: [linking7('a')] }), unknown, open({ role: 'reviewing', newCommits: false, reviewAsked: true }));
    expect(standing(known)).toEqual({});
    expect(standing(answered(known, open({ role: 'reviewing', newCommits: true, reviewAsked: true })))).toEqual({ a: ['pr.new-commits'] });
  });

  it('tells each change apart, so one there already marks nothing when a stronger one clears, and one hidden under a stronger one still marks', () => {
    const start = world({ sessions: [linking7('a')] });
    expect(history(after(start, open({ review: 'changes-requested', checks: 'failed' }), open({ review: 'changes-requested', checks: 'running' })))).toEqual({});
    expect(standing(after(start, open({ checks: 'failed' }), open({ checks: 'failed', conflict: true })))).toEqual({ a: ['pr.conflict'] });
  });

  it('marks an approval when the review turns approved, checks running or not, not when it shows again after a push’s checks, and only at the number a repository needs', () => {
    const start = world({ sessions: [linking7('a')] });
    expect(standing(after(start, open({ review: 'changes-requested' }), open({ review: 'approved', approvals: 1, checks: 'running' })))).toEqual({ a: ['pr.approved'] });
    expect(history(after(start, open({ review: 'approved', approvals: 1, checks: 'running' }), open({ review: 'approved', approvals: 1 })))).toEqual({});
    const two = world({ sessions: [linking7('a')], approvals: { 'acme/app': 2 } });
    expect(standing(after(two, open(), open({ review: 'approved', approvals: 1 })))).toEqual({});
    expect(standing(after(two, open({ review: 'approved', approvals: 1 }), open({ review: 'approved', approvals: 2 })))).toEqual({ a: ['pr.approved'] });
  });

  it('marks a request for your review when it comes, and not again while it stands', () => {
    const reviewed = (reviewAsked: boolean): Status => open({ role: 'reviewing', reviewAsked });
    const w = after(world({ sessions: [linking7('a')] }), reviewed(false), reviewed(true), reviewed(true));
    expect({ standing: standing(w), history: history(w) }).toEqual({ standing: { a: ['pr.review-requested'] }, history: {} });
  });

  it('names the PR in a reason by its key, as the github plugin keys it', () => {
    const w = after(world({ sessions: [linking7('a')] }), open(), open({ conflict: true }));
    expect(w.marks.needsYou.a.map((reason) => (isLinkReason(reason) ? reason.link : null))).toEqual([{ kind: 'pr', key: 'github.com/acme/app#7' }]);
  });

  it('keeps a conflict reason while GitHub works the conflict out, and settles all three it can take back once the PR is merged', () => {
    const start = world({ sessions: [linking7('a')] });
    expect(standing(after(start, open(), open({ conflict: true }), open({ conflict: null })))).toEqual({ a: ['pr.conflict'] });
    const all = after(start, open(), open({ checks: 'failed', conflict: true, review: 'changes-requested' }), MERGED);
    expect(standing(all)).toEqual({ a: ['pr.merged'] });
    expect([...history(all).a].sort()).toEqual(['pr.changes-requested resolved', 'pr.checks-failed resolved', 'pr.conflict resolved']);
  });

  it('marks on the first launch ever only an approval that reaches the number the repository needs', () => {
    const first = (approvals: number) => standing(after(firstLaunch({ sessions: [linking7('tab')], open: ['tab'], approvals: { 'acme/app': 2 } }), open({ review: 'approved', approvals })));
    expect(first(1)).toEqual({});
    expect(first(2)).toEqual({ tab: ['pr.approved'] });
  });

  it('marks a session that came to link the PR since the last answer with the others', () => {
    const before = after(world({ sessions: [linking7('a')] }), open());
    const w = answered({ ...before, setting: { ...before.setting, sessions: [linking7('a'), linking7('b')] } }, open({ conflict: true }));
    expect(standing(w)).toEqual({ a: ['pr.conflict'], b: ['pr.conflict'] });
  });

  it('marks a conflict that comes after GitHub was still working it out on a PR that had none', () => {
    expect(standing(after(world({ sessions: [linking7('a')] }), open(), open({ conflict: null }), open({ conflict: true })))).toEqual({ a: ['pr.conflict'] });
  });
});
