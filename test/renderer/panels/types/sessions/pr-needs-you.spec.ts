import type { Locator, Page } from '@playwright/test';
import { withKnownConflict, type OpenStatus, type Status } from '../../../../../bundled/plugins/claude-ui/github/status';
import { githubSaid } from '../../../../plugins';
import { session, type BridgeFixture } from '../../../support/fixture';
import { type App, expect, test } from '../../../support/harness';
import { needsYouFile, switchedOff } from '../../../support/needs-you';
import { row, tab, tabLabels } from '../../../support/window';

// A linked PR changing in a way that needs you marks every session that links it as needing you, with that change as its reason, running or not, finished ones left out (decided 2026-10-29).
// The github plugin tells what GitHub says of each PR on each run, which main tells the window of (`githubSaid`); the first look at the PR kind marks only the sessions with a tab or set aside to wait.
const page = (number: number): string => `https://github.com/acme/app/pull/${number}`;
const KEY7 = 'github.com/acme/app#7';
const open = (overrides: Partial<OpenStatus> = {}): Status => ({ state: 'open', role: 'own', draft: false, review: 'review-required', checks: 'passed', conflict: false, approvals: 0, newCommits: false, reviewAsked: false, changesRequested: [], ...overrides });
const MERGED: Status = { state: 'merged', role: 'own' };

const cold = session({ id: '00000000-0000-4000-8000-0000000000f1', title: 'Cold tab' });
const closed = session({ id: '00000000-0000-4000-8000-0000000000f2', title: 'No tab' });
const shelved = session({ id: '00000000-0000-4000-8000-0000000000f3', title: 'Archived' });
const other = session({ id: '00000000-0000-4000-8000-0000000000f4', title: 'Other PR' });
const all = [cold, closed, shelved, other];
const linked: Record<string, string[]> = { [cold.id]: [page(7)], [closed.id]: [page(7)], [shelved.id]: [page(7)], [other.id]: [page(8)] };

/** The github plugin's runs in one check: what it last saw of each PR, which a conflict GitHub is still working out is read against, as the plugin reads it (`withKnownConflict`). */
function runs(first: Record<number, Status>, links = linked): { fixture: Partial<BridgeFixture>; next: (app: App, statuses: Record<number, Status>) => Promise<void> } {
  let seen: Record<string, Status> = {};
  const said = (statuses: Record<number, Status>): ReturnType<typeof githubSaid> => {
    seen = Object.fromEntries(Object.entries(statuses).map(([number, status]) => [page(Number(number)), withKnownConflict(status, seen[page(Number(number))])]));
    return githubSaid(links, seen);
  };
  const boot = said(first);
  return {
    fixture: { sessions: all, openSessions: [cold.id], finished: { [shelved.id]: 1 }, history: Object.fromEntries(all.map((s) => [s.id, []])), pluginLinks: boot },
    /** The plugin's next run, GitHub saying `statuses`. */
    next: async (app: App, statuses: Record<number, Status>): Promise<void> => {
      await app.emit('onPluginLinks', said(statuses));
    },
  };
}

const needs = (dot: Locator): Promise<void> => expect(dot).toHaveClass(/\bneeds\b/);
const notNeeds = (dot: Locator): Promise<void> => expect(dot).not.toHaveClass(/\bneeds\b/);
const reasonsOf = (on: Page, id: string): Promise<unknown> => on.evaluate((key) => window.__claudeUiFixture.needsYou[key], id);

test("a linked PR merging marks every session that links it, with a tab or without, and not a finished one or another PR's", async ({ app, page: on }) => {
  const world = runs({ 7: open(), 8: open() });
  await app.boot(world.fixture);
  await notNeeds(row(on, closed.title).locator('.nudge'));
  await world.next(app, { 7: MERGED, 8: open() });
  for (const dot of [row(on, closed.title).locator('.nudge'), row(on, cold.title).locator('.nudge'), tab(on, cold.title).locator('.nudge')]) {
    await needs(dot);
    await expect(dot).toHaveAttribute('data-tooltip', 'Needs you — PR #7 — merged');
  }
  await notNeeds(row(on, other.title).locator('.nudge'));
  await expect.poll(() => on.evaluate(() => Object.keys(window.__claudeUiFixture.needsYou).sort())).toEqual([cold.id, closed.id].sort());
});

test("a needs-you line names its PR's title, the tab's dot as the row's, once GitHub has given it", async ({ app, page: on }) => {
  const world = runs({ 7: open(), 8: open() });
  await app.boot(world.fixture);
  await world.next(app, { 7: { ...MERGED, title: 'Scheduler tick per host' }, 8: open() });
  for (const dot of [row(on, closed.title).locator('.nudge'), tab(on, cold.title).locator('.nudge')]) await expect(dot).toHaveAttribute('data-tooltip', 'Needs you — PR #7 · Scheduler tick per host — merged');
});

test('a running session is marked too, and a prompt there takes it off', async ({ app, page: on }) => {
  const world = runs({ 7: open(), 8: open() });
  await app.boot(world.fixture);
  await tabLabels(on).filter({ hasText: cold.title }).click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  await app.emit('onSessionStatus', cold.id, 'ready', '', 'Stop');
  await world.next(app, { 7: open({ review: 'changes-requested' }), 8: open() });
  await needs(tab(on, cold.title).locator('.nudge'));
  // The tooltip lists every state, the one the dot shows first (decided 2026-11-06).
  await expect(tab(on, cold.title).locator('.nudge')).toHaveAttribute('data-tooltip', 'Needs you — PR #7 — changes requested\nAt its prompt');
  await app.emit('onSessionStatus', cold.id, 'busy', '', 'UserPromptSubmit');
  await notNeeds(tab(on, cold.title).locator('.nudge'));
});

// Every change of one look is a reason of its own type, at the same moment, and the dot names them together (decided 2026-11-06).
test('a PR turning approved with failing checks marks a reason for each, named together on one line', async ({ app, page: on }) => {
  const world = runs({ 7: open(), 8: open() });
  await app.boot(world.fixture);
  await world.next(app, { 7: open({ review: 'approved', approvals: 1, checks: 'failed' }), 8: open() });
  await expect(row(on, closed.title).locator('.nudge')).toHaveAttribute('data-tooltip', 'Needs you — PR #7 — checks failed, approved');
  const at = expect.any(Number);
  await expect.poll(() => reasonsOf(on, closed.id)).toEqual([
    { type: 'pr.checks-failed', at, link: { kind: 'pr', key: KEY7 } },
    { type: 'pr.approved', at, link: { kind: 'pr', key: KEY7 } },
  ]);
});

// A reason GitHub takes back is settled as resolved (decided 2026-11-14): checks that run again no longer fail, and the rest of the PR's reasons stand.
test("failing checks that run again take that reason off, into the session's history as resolved, and leave the approval marked with it", async ({ app, page: on }) => {
  const world = runs({ 7: open(), 8: open() });
  await app.boot(world.fixture);
  await world.next(app, { 7: open({ review: 'approved', approvals: 1, checks: 'failed' }), 8: open() });
  const dot = row(on, closed.title).locator('.nudge');
  await expect(dot).toHaveAttribute('data-tooltip', 'Needs you — PR #7 — checks failed, approved');
  await world.next(app, { 7: open({ review: 'approved', approvals: 1, checks: 'running' }), 8: open() });
  await expect(dot).toHaveAttribute('data-tooltip', 'Needs you — PR #7 — approved');
  await expect.poll(() => reasonsOf(on, closed.id)).toEqual([{ type: 'pr.approved', at: expect.any(Number), link: { kind: 'pr', key: KEY7 } }]);
  await expect.poll(() => on.evaluate((id) => window.__claudeUiFixture.needsYouHistory[id], closed.id)).toEqual([expect.objectContaining({ type: 'pr.checks-failed', by: 'resolved' })]);
});

// GitHub working a conflict out again after a push says nothing yet, so only its answer of no conflict takes the reason off.
test('a conflict stays while GitHub works it out again, and goes once GitHub says there is none', async ({ app, page: on }) => {
  const world = runs({ 7: open(), 8: open() });
  await app.boot(world.fixture);
  await world.next(app, { 7: open({ conflict: true }), 8: open() });
  const dot = row(on, closed.title).locator('.nudge');
  await expect(dot).toHaveAttribute('data-tooltip', 'Needs you — PR #7 — merge conflict');
  await world.next(app, { 7: open({ conflict: null }), 8: open() });
  await needs(dot);
  await world.next(app, { 7: open({ conflict: false }), 8: open() });
  await notNeeds(dot);
});

test('changes requested go once the review no longer asks for them', async ({ app, page: on }) => {
  const world = runs({ 7: open(), 8: open() });
  await app.boot(world.fixture);
  await world.next(app, { 7: open({ review: 'changes-requested', changesRequested: ['r1'] }), 8: open() });
  const dot = row(on, closed.title).locator('.nudge');
  await expect(dot).toHaveAttribute('data-tooltip', 'Needs you — PR #7 — changes requested');
  await world.next(app, { 7: open({ changesRequested: ['r1'] }), 8: open() });
  await notNeeds(dot);
});

// A PR type `needsYou` switches off marks nothing; the others found in the same look still do (decided 2026-11-06).
test('with approved switched off, a PR turning approved with failing checks marks only the failing checks', async ({ app, page: on }) => {
  const world = runs({ 7: open(), 8: open() });
  await app.boot({ ...world.fixture, settings: needsYouFile(switchedOff('pr.approved')) });
  await world.next(app, { 7: open({ review: 'approved', approvals: 1, checks: 'failed' }), 8: open() });
  await expect(row(on, closed.title).locator('.nudge')).toHaveAttribute('data-tooltip', 'Needs you — PR #7 — checks failed');
  await expect.poll(() => reasonsOf(on, closed.id)).toEqual([{ type: 'pr.checks-failed', at: expect.any(Number), link: { kind: 'pr', key: KEY7 } }]);
});

// A whole category switched off: none of its types marks.
test('with Finish up switched off, a PR merging marks nothing', async ({ app, page: on }) => {
  const world = runs({ 7: open(), 8: open() });
  await app.boot({ ...world.fixture, settings: needsYouFile(switchedOff('finish-up')) });
  await world.next(app, { 7: MERGED, 8: open() });
  await expect(row(on, closed.title).locator('.pr-badge')).toHaveAttribute('data-tooltip', /1 merged/);
  await notNeeds(row(on, closed.title).locator('.nudge'));
  expect(await app.calls('markNeedsYou')).toEqual([]);
});

// The reasons are kept side by side, the PR's ranked first, and the dot on show follows a reason added while it is drawn.
test('a session that needs you already gets the PR reason beside it, listed first, on a dot already on show', async ({ app, page: on }) => {
  const world = runs({ 7: open(), 8: open() });
  await app.boot({ ...world.fixture, needsYou: { [cold.id]: [{ type: 'app.was-running', at: 1, how: 'quit' }] } });
  const dot = tab(on, cold.title).locator('.nudge');
  await expect(dot).toHaveAttribute('data-tooltip', 'Needs you — was running when the app quit');
  await world.next(app, { 7: open({ conflict: true }), 8: open() });
  await expect(dot).toHaveAttribute('data-tooltip', 'Needs you — PR #7 — merge conflict\nNeeds you — was running when the app quit');
});

test('approved marks when the review turns approved, and not when it shows again after a push', async ({ app, page: on }) => {
  const world = runs({ 7: open(), 8: open() });
  await app.boot(world.fixture);
  await world.next(app, { 7: open({ review: 'approved', approvals: 1 }), 8: open() });
  await expect(row(on, closed.title).locator('.nudge')).toHaveAttribute('data-tooltip', 'Needs you — PR #7 — approved');
  await world.next(app, { 7: open({ review: 'approved', approvals: 1, checks: 'running' }), 8: open() });
  await expect(row(on, closed.title).locator('.pr-badge')).toHaveAttribute('data-tooltip', /checks running/);
  await world.next(app, { 7: open({ review: 'approved', approvals: 1 }), 8: open() });
  await expect(row(on, closed.title).locator('.pr-badge')).toHaveAttribute('data-tooltip', /1 approved/);
  expect((await app.calls('markNeedsYou')).length).toBe(1);
});

test('a closed PR opened again marks as reopened', async ({ app, page: on }) => {
  const world = runs({ 7: { state: 'closed', role: 'own' }, 8: open() });
  await app.boot(world.fixture);
  await world.next(app, { 7: open(), 8: open() });
  await expect(row(on, closed.title).locator('.nudge')).toHaveAttribute('data-tooltip', 'Needs you — PR #7 — reopened');
});

// Nothing seen before: only the sessions set aside to wait, with a tab or a later mark, are marked, not every ended session never marked finished (decided 2026-10-29).
test('the first look marks the sessions with a tab or a later mark whose PRs need you, and no other; the next run marks nothing new', async ({ app, page: on }) => {
  const setAside = session({ id: '00000000-0000-4000-8000-0000000000f5', title: 'Set aside' });
  const world = runs({ 7: MERGED, 8: open() }, { ...linked, [setAside.id]: [page(7)] });
  await app.boot({ ...world.fixture, sessions: [...all, setAside], history: { ...world.fixture.history, [setAside.id]: [] }, setAside: { [setAside.id]: { due: null, at: 1 } } });
  for (const title of [cold.title, setAside.title]) await expect(row(on, title).locator('.nudge')).toHaveAttribute('data-tooltip', 'Needs you — PR #7 — merged');
  await notNeeds(row(on, closed.title).locator('.nudge'));
  await notNeeds(row(on, other.title).locator('.nudge'));
  await world.next(app, { 7: MERGED, 8: open() });
  await expect(row(on, other.title).locator('.pr-badge')).toHaveAttribute('data-tooltip', /awaiting review/);
  expect((await app.calls('markNeedsYou')).length).toBe(1);
});

// A PR type fires only for the roles its file lists (design decision 110): a conflict asks the author to act, so the shipped one fires on your own PR alone.
test('a conflict marks the sessions linking your own PR, not those linking a PR you review, until needsYou adds that role', async ({ app, page: on }) => {
  const reviewed = (overrides: Partial<OpenStatus> = {}): Status => open({ role: 'reviewing', ...overrides });
  const world = runs({ 7: open(), 8: reviewed() });
  await app.boot(world.fixture);
  await world.next(app, { 7: open({ conflict: true }), 8: reviewed({ conflict: true }) });
  await expect(row(on, closed.title).locator('.nudge')).toHaveAttribute('data-tooltip', 'Needs you — PR #7 — merge conflict');
  await notNeeds(row(on, other.title).locator('.nudge'));

  await app.settingsOnDisk(needsYouFile({ 'pr.conflict': { roles: ['own', 'reviewing'] } }));
  await world.next(app, { 7: open({ conflict: true }), 8: reviewed() });
  await world.next(app, { 7: open({ conflict: true }), 8: reviewed({ conflict: true }) });
  await expect(row(on, other.title).locator('.nudge')).toHaveAttribute('data-tooltip', 'Needs you — PR #8 — merge conflict');
});

test('a PR you review marks its sessions for new commits since your review, and for your review asked again, and your own PR marks for neither', async ({ app, page: on }) => {
  const reviewed = (overrides: Partial<OpenStatus> = {}): Status => open({ role: 'reviewing', ...overrides });
  const world = runs({ 7: open(), 8: reviewed() });
  await app.boot(world.fixture);
  await world.next(app, { 7: open({ newCommits: true, reviewAsked: true }), 8: reviewed({ newCommits: true, reviewAsked: true }) });
  await expect(row(on, other.title).locator('.nudge')).toHaveAttribute('data-tooltip', 'Needs you — PR #8 — new commits since your review, your review asked again');
  await notNeeds(row(on, closed.title).locator('.nudge'));
});

// A new reason is news, so it takes the read mark off as a new status from claude does: news is never born read.
test('a session marked read is unread again when a PR change marks it with a reason of another kind', async ({ app, page: on }) => {
  const world = runs({ 7: open(), 8: open() });
  await app.boot({ ...world.fixture, needsYou: { [closed.id]: [{ type: 'app.was-running', at: Date.now() - 60_000, how: 'quit' }] } });
  const dot = row(on, closed.title).locator('.nudge');
  await dot.click();
  await expect(dot).toHaveClass(/\backed\b/);
  await world.next(app, { 7: MERGED, 8: open() });
  await expect(dot).toHaveAttribute('data-tooltip', /PR #7 — merged/);
  await expect(dot).not.toHaveClass(/\backed\b/);
});

test("a session marked read is unread again when its PR's next change replaces that PR's reason", async ({ app, page: on }) => {
  const world = runs({ 7: open(), 8: open() });
  await app.boot(world.fixture);
  await world.next(app, { 7: open({ conflict: true }), 8: open() });
  const dot = row(on, closed.title).locator('.nudge');
  await expect(dot).toHaveAttribute('data-tooltip', 'Needs you — PR #7 — merge conflict');
  await dot.click();
  await expect(dot).toHaveClass(/\backed\b/);
  await world.next(app, { 7: open({ conflict: true, checks: 'failed' }), 8: open() });
  await expect(dot).toHaveAttribute('data-tooltip', /PR #7 — checks failed/);
  await expect(dot).not.toHaveClass(/\backed\b/);
});
