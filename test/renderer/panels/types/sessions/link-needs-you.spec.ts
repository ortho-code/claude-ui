import type { Locator, Page } from '@playwright/test';
import { TICKET, TICKETS, ticketsReport, type TestTicket } from '../../../../tickets';
import { session, type BridgeFixture } from '../../../support/fixture';
import { type App, expect, test } from '../../../support/harness';
import { needsYouFile, switchedOff } from '../../../support/needs-you';
import { row, rowMark, tab, tabLabels } from '../../../support/window';

// A linked link changing in a way that needs you marks every session that links it as needing you, with that change as its reason, running or not, finished ones left out (decided 2026-10-29).
// A plugin tells what it knows of each link on each run, which main tells the window of; the first look at a kind marks only the sessions with a tab or a hold on their reasons, waiting for news.
type Said = Omit<TestTicket, 'n'>;
const KEY7 = 'T-7';

/** The fixture's needs-you types these checks see marked or change, by their full names. */
const FAILING = `${TICKETS}/ticket.failing`;
const REVIEW = `${TICKETS}/ticket.review`;
const BLOCKED = `${TICKETS}/ticket.blocked`;
const OPEN: Said = { state: ['open'] };
const DONE: Said = { state: ['done'] };

const cold = session({ id: '00000000-0000-4000-8000-0000000000f1', title: 'Cold tab' });
const closed = session({ id: '00000000-0000-4000-8000-0000000000f2', title: 'No tab' });
const shelved = session({ id: '00000000-0000-4000-8000-0000000000f3', title: 'Archived' });
const other = session({ id: '00000000-0000-4000-8000-0000000000f4', title: 'Other ticket' });
const all = [cold, closed, shelved, other];
const linked: Record<string, number[]> = { [cold.id]: [7], [closed.id]: [7], [shelved.id]: [7], [other.id]: [8] };

/** The plugin's runs in one check: each says what it knows of each ticket, by number, the tickets yours unless it says otherwise. */
function runs(first: Record<number, Said>, links = linked): { fixture: Partial<BridgeFixture>; next: (app: App, said: Record<number, Said>) => Promise<void> } {
  const report = (said: Record<number, Said>): ReturnType<typeof ticketsReport> => ticketsReport(Object.fromEntries(Object.entries(links).map(([id, numbers]) => [id, numbers.map((n) => ({ n, role: 'owner' as const, ...said[n] }))])));
  return {
    fixture: { sessions: all, openSessions: [cold.id], finished: { [shelved.id]: 1 }, history: Object.fromEntries(all.map((s) => [s.id, []])), pluginLinks: [report(first)] },
    /** The plugin's next run, saying `said`. */
    next: async (app: App, said: Record<number, Said>): Promise<void> => {
      await app.emit('onPluginLinks', [report(said)]);
    },
  };
}

const needs = (dot: Locator): Promise<void> => expect(dot).toHaveClass(/\bneeds\b/);
const notNeeds = (dot: Locator): Promise<void> => expect(dot).not.toHaveClass(/\bneeds\b/);
const reasonsOf = (on: Page, id: string): Promise<unknown> => on.evaluate((key) => window.__claudeUiFixture.needsYou[key], id);

test("a linked ticket done marks every session that links it, with a tab or without, and not a finished one or another ticket's", async ({ app, page: on }) => {
  const world = runs({ 7: OPEN, 8: OPEN });
  await app.boot(world.fixture);
  await notNeeds(row(on, closed.title).locator('.nudge'));
  await world.next(app, { 7: DONE, 8: OPEN });
  for (const dot of [row(on, closed.title).locator('.nudge'), row(on, cold.title).locator('.nudge'), tab(on, cold.title).locator('.nudge')]) {
    await needs(dot);
    await expect(dot).toHaveAttribute('data-tooltip', 'Needs you — ticket T-7 — is done');
  }
  await notNeeds(row(on, other.title).locator('.nudge'));
  await expect.poll(() => on.evaluate(() => Object.keys(window.__claudeUiFixture.needsYou).sort())).toEqual([cold.id, closed.id].sort());
});

test("a needs-you line names its link's title, the tab's dot as the row's, once the plugin has given it", async ({ app, page: on }) => {
  const world = runs({ 7: OPEN, 8: OPEN });
  await app.boot(world.fixture);
  await world.next(app, { 7: { ...DONE, title: 'Scheduler tick per host' }, 8: OPEN });
  for (const dot of [row(on, closed.title).locator('.nudge'), tab(on, cold.title).locator('.nudge')]) await expect(dot).toHaveAttribute('data-tooltip', 'Needs you — ticket T-7 · Scheduler tick per host — is done');
});

test('a running session is marked too, and a prompt there takes it off', async ({ app, page: on }) => {
  const world = runs({ 7: OPEN, 8: OPEN });
  await app.boot(world.fixture);
  await tabLabels(on).filter({ hasText: cold.title }).click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  await app.emit('onSessionStatus', cold.id, 'ready', '', 'Stop');
  await world.next(app, { 7: { state: ['rejected'] }, 8: OPEN });
  await needs(tab(on, cold.title).locator('.nudge'));
  // The tooltip lists every state, the one the dot shows first (decided 2026-11-06).
  await expect(tab(on, cold.title).locator('.nudge')).toHaveAttribute('data-tooltip', 'Needs you — ticket T-7 — was sent back\nAt its prompt');
  await app.emit('onSessionStatus', cold.id, 'busy', '', 'UserPromptSubmit');
  await notNeeds(tab(on, cold.title).locator('.nudge'));
});

// Every change of one look is a reason of its own type, at the same moment, and the dot names them together (decided 2026-11-06).
test('a ticket turning ready for review with failing checks marks a reason for each, named together on one line', async ({ app, page: on }) => {
  const world = runs({ 7: OPEN, 8: OPEN });
  await app.boot(world.fixture);
  await world.next(app, { 7: { state: ['failing', 'review'] }, 8: OPEN });
  await expect(row(on, closed.title).locator('.nudge')).toHaveAttribute('data-tooltip', 'Needs you — ticket T-7 — has failing checks, is ready for review');
  const at = expect.any(Number);
  await expect.poll(() => reasonsOf(on, closed.id)).toEqual([
    { type: FAILING, at, link: { kind: TICKET, key: KEY7 } },
    { type: REVIEW, at, link: { kind: TICKET, key: KEY7 } },
  ]);
});

// A reason the plugin takes back is settled as resolved (decided 2026-11-14), and the rest of the link's reasons stand.
test("failing checks that pass again take that reason off, into the session's history as resolved, and leave the review marked with it", async ({ app, page: on }) => {
  const world = runs({ 7: OPEN, 8: OPEN });
  await app.boot(world.fixture);
  await world.next(app, { 7: { state: ['failing', 'review'] }, 8: OPEN });
  const dot = row(on, closed.title).locator('.nudge');
  await expect(dot).toHaveAttribute('data-tooltip', 'Needs you — ticket T-7 — has failing checks, is ready for review');
  await world.next(app, { 7: { state: ['review'] }, 8: OPEN });
  await expect(dot).toHaveAttribute('data-tooltip', 'Needs you — ticket T-7 — is ready for review');
  await expect.poll(() => reasonsOf(on, closed.id)).toEqual([{ type: REVIEW, at: expect.any(Number), link: { kind: TICKET, key: KEY7 } }]);
  await expect.poll(() => on.evaluate((id) => window.__claudeUiFixture.needsYouHistory[id], closed.id)).toEqual([expect.objectContaining({ type: FAILING, by: 'resolved' })]);
});

// A type `needsYou` switches off marks nothing; the others found in the same look still do (decided 2026-11-06).
test('with ready for review switched off, a ticket turning ready for review with failing checks marks only the failing checks', async ({ app, page: on }) => {
  const world = runs({ 7: OPEN, 8: OPEN });
  await app.boot({ ...world.fixture, settings: needsYouFile(switchedOff(REVIEW)) });
  await world.next(app, { 7: { state: ['failing', 'review'] }, 8: OPEN });
  await expect(row(on, closed.title).locator('.nudge')).toHaveAttribute('data-tooltip', 'Needs you — ticket T-7 — has failing checks');
  await expect.poll(() => reasonsOf(on, closed.id)).toEqual([{ type: FAILING, at: expect.any(Number), link: { kind: TICKET, key: KEY7 } }]);
});

// A whole category switched off: none of its types marks.
test('with Finish up switched off, a ticket done marks nothing', async ({ app, page: on }) => {
  const world = runs({ 7: OPEN, 8: OPEN });
  await app.boot({ ...world.fixture, settings: needsYouFile(switchedOff('finish-up')) });
  await world.next(app, { 7: DONE, 8: OPEN });
  await expect(rowMark(on, closed.title, TICKET)).toHaveAttribute('data-tooltip', /1 done/);
  await notNeeds(row(on, closed.title).locator('.nudge'));
  expect(await app.calls('markNeedsYou')).toEqual([]);
});

// The reasons are kept side by side, the link's ranked first, and the dot on show follows a reason added while it is drawn.
test('a session that needs you already gets the ticket reason beside it, listed first, on a dot already on show', async ({ app, page: on }) => {
  const world = runs({ 7: OPEN, 8: OPEN });
  await app.boot({ ...world.fixture, needsYou: { [cold.id]: [{ type: 'app.was-running', at: 1, how: 'quit' }] } });
  const dot = tab(on, cold.title).locator('.nudge');
  await expect(dot).toHaveAttribute('data-tooltip', 'Needs you — was running when the app quit');
  await world.next(app, { 7: { state: ['blocked'] }, 8: OPEN });
  await expect(dot).toHaveAttribute('data-tooltip', 'Needs you — ticket T-7 — is blocked\nNeeds you — was running when the app quit');
});

// A type with `from` marks a change out of that state only.
test('a done ticket opened again marks as open again', async ({ app, page: on }) => {
  const world = runs({ 7: DONE, 8: OPEN });
  await app.boot(world.fixture);
  await world.next(app, { 7: OPEN, 8: OPEN });
  await expect(row(on, closed.title).locator('.nudge')).toHaveAttribute('data-tooltip', 'Needs you — ticket T-7 — is open again');
});

// Nothing seen before: only the sessions waiting for news, with a tab or a plugin's hold on their reasons, are marked, not every ended session never marked finished (decided 2026-10-29).
test("the first look marks the sessions with a tab or a plugin's hold whose tickets need you, and no other; the next run marks nothing new", async ({ app, page: on }) => {
  const held = session({ id: '00000000-0000-4000-8000-0000000000f5', title: 'Held' });
  const world = runs({ 7: DONE, 8: OPEN }, { ...linked, [held.id]: [7] });
  // Held up to a moment before the change, so its news shows.
  await app.boot({ ...world.fixture, sessions: [...all, held], history: { ...world.fixture.history, [held.id]: [] }, pluginHolds: [{ plugin: 'acme/later', from: '/holds' }], sessionData: { 'acme/later': { [held.id]: { holds: 1 } } } });
  for (const title of [cold.title, held.title]) await expect(row(on, title).locator('.nudge')).toHaveAttribute('data-tooltip', 'Needs you — ticket T-7 — is done');
  await notNeeds(row(on, closed.title).locator('.nudge'));
  await notNeeds(row(on, other.title).locator('.nudge'));
  await world.next(app, { 7: DONE, 8: OPEN });
  await expect(rowMark(on, other.title, TICKET)).toHaveAttribute('data-tooltip', /1 open/);
  expect((await app.calls('markNeedsYou')).length).toBe(1);
});

// A type fires only for the roles its file lists (design decision 110): a blocked ticket is its owner's to unblock.
test('a blocked ticket marks the sessions linking a ticket you own, not those linking one you watch, until needsYou adds that role', async ({ app, page: on }) => {
  const watched = (state: string[]): Said => ({ state, role: 'watcher' });
  const world = runs({ 7: OPEN, 8: watched(['open']) });
  await app.boot(world.fixture);
  await world.next(app, { 7: { state: ['blocked'] }, 8: watched(['blocked']) });
  await expect(row(on, closed.title).locator('.nudge')).toHaveAttribute('data-tooltip', 'Needs you — ticket T-7 — is blocked');
  await notNeeds(row(on, other.title).locator('.nudge'));

  await app.settingsOnDisk(needsYouFile({ [BLOCKED]: { roles: ['owner', 'watcher'] } }));
  await world.next(app, { 7: { state: ['blocked'] }, 8: watched(['open']) });
  await world.next(app, { 7: { state: ['blocked'] }, 8: watched(['blocked']) });
  await expect(row(on, other.title).locator('.nudge')).toHaveAttribute('data-tooltip', 'Needs you — ticket T-8 — is blocked');
});

// A new reason is news, so it takes the read mark off as a new status from claude does: news is never born read.
test('a session marked read is unread again when a ticket change marks it with a reason of another kind', async ({ app, page: on }) => {
  const world = runs({ 7: OPEN, 8: OPEN });
  await app.boot({ ...world.fixture, needsYou: { [closed.id]: [{ type: 'app.was-running', at: Date.now() - 60_000, how: 'quit' }] } });
  const dot = row(on, closed.title).locator('.nudge');
  await dot.click();
  await expect(dot).toHaveClass(/\backed\b/);
  await world.next(app, { 7: DONE, 8: OPEN });
  await expect(dot).toHaveAttribute('data-tooltip', /ticket T-7 — is done/);
  await expect(dot).not.toHaveClass(/\backed\b/);
});

test("a session marked read is unread again when its ticket's next change replaces that ticket's reason", async ({ app, page: on }) => {
  const world = runs({ 7: OPEN, 8: OPEN });
  await app.boot(world.fixture);
  await world.next(app, { 7: { state: ['blocked'] }, 8: OPEN });
  const dot = row(on, closed.title).locator('.nudge');
  await expect(dot).toHaveAttribute('data-tooltip', 'Needs you — ticket T-7 — is blocked');
  await dot.click();
  await expect(dot).toHaveClass(/\backed\b/);
  await world.next(app, { 7: { state: ['blocked', 'failing'] }, 8: OPEN });
  await expect(dot).toHaveAttribute('data-tooltip', /ticket T-7 — .*has failing checks/);
  await expect(dot).not.toHaveClass(/\backed\b/);
});
