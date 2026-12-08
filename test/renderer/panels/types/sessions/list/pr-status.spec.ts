import type { Locator, Page } from '@playwright/test';
import type { OpenStatus, Status } from '../../../../../../bundled/plugins/claude-ui/github/status';
import type { SessionSummary } from '../../../../../../src/shared/types';
import { githubSaid } from '../../../../../plugins';
import { session, settingsFileWith } from '../../../../support/fixture';
import { expect, test } from '../../../../support/harness';
import { lookOf, token } from '../../../../support/looks';
import { needsYouFile } from '../../../../support/needs-you';
import { row, tab } from '../../../../support/window';

// A session's PR mark takes the colour its PRs roll up to, and its tooltip says what set it, from what the github plugin tells of each PR, which the window is given as main tells of a run (`githubSaid`).
const page = (number: number, repository = 'Acme/demo'): string => `https://github.com/${repository}/pull/${number}`;
const open = (over: Partial<OpenStatus> = {}): Status => ({ state: 'open', role: 'own', draft: false, review: 'review-required', checks: 'passed', conflict: false, approvals: 0, newCommits: false, reviewAsked: false, changesRequested: [], ...over });

const marked = (id: string, title: string): SessionSummary => session({ id: `00000000-0000-4000-8000-0000000000f${id}`, title });
const failing = marked('1', 'Failing beside merged');
const asked = marked('2', 'Changes asked');
const ready = marked('3', 'Ready to merge');
const waiting = marked('4', 'Waiting for review');
const done = marked('5', 'All done');
const none = marked('c', 'Linked none');
const linked = { [failing.id]: [page(12), page(7)], [asked.id]: [page(3)], [ready.id]: [page(4)], [waiting.id]: [page(5)], [done.id]: [page(6), page(8)] };
const said: Record<string, Status> = {
  [page(12)]: open({ checks: 'failed' }),
  [page(7)]: { state: 'merged', role: 'own' },
  [page(3)]: open({ review: 'changes-requested' }),
  [page(4)]: open({ review: 'approved', approvals: 1 }),
  [page(5)]: open(),
  [page(6)]: { state: 'merged', role: 'own' },
  [page(8)]: { state: 'closed', role: 'own' },
};
const sessions = [failing, asked, ready, waiting, done];
const states = { sessions, history: Object.fromEntries(sessions.map((s) => [s.id, []])), pluginLinks: githubSaid(linked, said) };
const mark = (on: Page, title: string): Locator => row(on, title).locator('.pr-badge');

test("a session's PR mark takes the colour its PRs roll up to, outline and count alike, and its tooltip says what set it", async ({ app, page: on }) => {
  await app.boot(states);
  const expected: [title: string, colour: string, says: string][] = [
    [failing.title, '--failed', '2 PRs linked to this session — 1 with failing checks — click to list them'],
    [asked.title, '--waiting', '1 PR linked to this session — 1 with changes requested — click to list them'],
    [ready.title, '--ready', '1 PR linked to this session — 1 approved — click to list them'],
    [waiting.title, '--accent', '1 PR linked to this session — 1 awaiting review — click to list them'],
    [done.title, '--muted', '2 PRs linked to this session — 1 merged, 1 closed — click to list them'],
  ];
  for (const [title, colour, says] of expected) {
    await expect(mark(on, title)).toHaveAttribute('data-tooltip', says);
    const look = await lookOf(mark(on, title));
    expect(look.color).toBe(await token(on, colour));
    expect(look.border).toBe(await token(on, colour));
  }
});

test("a PR mark fills with its own colour on hover, as the accent's fills", async ({ app, page: on }) => {
  await app.boot(states);
  await mark(on, failing.title).hover();
  expect((await lookOf(mark(on, failing.title))).background).toBe(await token(on, '--failed'));
  await mark(on, done.title).hover();
  expect((await lookOf(mark(on, done.title))).background).toBe(await token(on, '--muted'));
});

test('when the plugin could not ask GitHub, every PR mark keeps the accent and says why, whatever it last knew', async ({ app, page: on }) => {
  await app.boot({ ...states, pluginLinks: githubSaid(linked, said, { problem: 'gh is not logged in; run gh auth login' }) });
  await expect(mark(on, failing.title)).toHaveAttribute('data-tooltip', '2 PRs linked to this session — no status: gh is not logged in; run gh auth login — click to list them');
  expect((await lookOf(mark(on, failing.title))).color).toBe(await token(on, '--accent'));
  expect((await lookOf(mark(on, done.title))).color).toBe(await token(on, '--accent'));
});

test("a PR mark follows the plugin's next run", async ({ app, page: on }) => {
  await app.boot({ ...states, pluginLinks: githubSaid(linked, { ...said, [page(12)]: open({ checks: 'running' }) }) });
  await expect(mark(on, failing.title)).toHaveAttribute('data-tooltip', '2 PRs linked to this session — 1 with checks running — click to list them');
  await app.emit('onPluginLinks', githubSaid(linked, said));
  await expect(mark(on, failing.title)).toHaveAttribute('data-tooltip', '2 PRs linked to this session — 1 with failing checks — click to list them');
  expect((await lookOf(mark(on, failing.title))).color).toBe(await token(on, '--failed'));
});

test('with asking GitHub switched off, every PR mark keeps the accent and says so', async ({ app, page: on }) => {
  await app.boot({ ...states, pluginLinks: githubSaid(linked, {}, { problem: 'Asking GitHub is switched off in Settings › Plugins' }) });
  await expect(mark(on, failing.title)).toHaveAttribute('data-tooltip', '2 PRs linked to this session — no status: Asking GitHub is switched off in Settings › Plugins — click to list them');
  expect((await lookOf(mark(on, failing.title))).color).toBe(await token(on, '--accent'));
});

const items = (on: Page, menu = '.kebab-menu'): Locator => on.locator(`${menu} button`);
const dotColours = (list: Locator): Promise<string[]> => list.locator('.nudge').evaluateAll((dots) => dots.map((dot) => getComputedStyle(dot).backgroundColor));
/** Each item's two lines: the PR's reference, and what is said of it under it, null where nothing is. */
const lines = (list: Locator): Promise<[string | null, string | null][]> =>
  list.evaluateAll((buttons) => buttons.map((button) => [button.querySelector('.menu-item-label')?.textContent ?? null, button.querySelector('.menu-item-detail')?.textContent ?? null]));

test("each PR in a mark's list and in a tab's options says its repository and state on a line under it, led by a dot in its own ink", async ({ app, page: on }) => {
  await app.boot({ ...states, openSessions: [failing.id] });
  await mark(on, failing.title).click();
  await expect(items(on)).toHaveCount(2);
  expect(await lines(items(on))).toEqual([
    ['#12', 'Acme/demo · checks failed'],
    ['#7', 'Acme/demo · merged'],
  ]);
  expect(await dotColours(items(on))).toEqual([await token(on, '--failed'), await token(on, '--muted')]);
  await mark(on, failing.title).click();

  await tab(on, failing.title).locator('.tab-kebab').click();
  await on.locator('.kebab-menu button', { hasText: 'PRs (2)' }).click();
  const submenu = items(on, '.kebab-menu.submenu');
  await expect(submenu).toHaveCount(2);
  expect(await lines(submenu)).toEqual([
    ['#12', 'Acme/demo · checks failed'],
    ['#7', 'Acme/demo · merged'],
  ]);
  expect(await dotColours(submenu)).toEqual([await token(on, '--failed'), await token(on, '--muted')]);
});

test('each PR in a list says when it merged or closed, and since when an open one is open, where GitHub said so', async ({ app, page: on }) => {
  await on.clock.setFixedTime(new Date(2026, 10, 12, 15, 0));
  const dated = marked('7', 'Dated PRs');
  const datedSaid: Record<string, Status> = {
    [page(21)]: { state: 'merged', role: 'own', openedAt: '2026-11-02T09:00:00Z', settledAt: '2026-11-09T13:02:00Z' },
    [page(22)]: open({ openedAt: '2026-11-10T07:30:00Z' }),
    [page(23)]: { state: 'closed', role: 'own' },
  };
  await app.boot({ sessions: [dated], history: { [dated.id]: [] }, pluginLinks: githubSaid({ [dated.id]: [page(21), page(22), page(23)] }, datedSaid) });
  await mark(on, dated.title).click();
  await expect(items(on)).toHaveCount(3);
  // The window's time zone is Amsterdam's, an hour past UTC in November.
  expect(await lines(items(on))).toEqual([
    ['#21', 'Acme/demo · merged ma 9 nov, 14:02'],
    ['#22', 'Acme/demo · review required · open since di 10 nov, 08:30'],
    ['#23', 'Acme/demo · closed'],
  ]);
});

test("a PR's list item names someone else's PR by your role, and counts an open PR's approvals against its repository's number", async ({ app, page: on }) => {
  const theirs = marked('6', 'Reviewing theirs');
  const twoNeeded = { approvals: { 'acme/demo': 2 } };
  await app.boot({
    ...states,
    sessions: [...sessions, theirs],
    history: { ...states.history, [theirs.id]: [] },
    pluginLinks: githubSaid({ ...linked, [theirs.id]: [page(9), page(10)] }, { ...said, [page(9)]: open({ role: 'reviewing', review: 'changes-requested', approvals: 1 }), [page(10)]: { state: 'merged', role: 'other' } }, twoNeeded),
  });
  await mark(on, theirs.title).click();
  await expect(items(on)).toHaveCount(2);
  expect(await lines(items(on))).toEqual([
    ['#9', 'Acme/demo · reviewing · changes requested · waiting on the author · 1 of 2 approvals'],
    ['#10', 'Acme/demo · someone else’s · merged'],
  ]);
  // Neither line is cut: the longest still fits the menu's width, the line under the reference wrapping where it would not.
  const cut = await items(on).evaluateAll((buttons) => buttons.flatMap((button) => [...button.querySelectorAll<HTMLElement>('.menu-item-label, .menu-item-detail')]).filter((line) => line.scrollWidth > line.clientWidth).length);
  expect(cut).toBe(0);
  await mark(on, theirs.title).click();

  // GitHub calls #4 approved, but its repository needs two approvals and it has one, so it awaits review in the accent.
  await expect(mark(on, ready.title)).toHaveAttribute('data-tooltip', '1 PR linked to this session — 1 awaiting review — click to list them');
  expect((await lookOf(mark(on, ready.title))).color).toBe(await token(on, '--accent'));
  await mark(on, ready.title).click();
  await expect(items(on)).toHaveCount(1);
  expect(await lines(items(on))).toEqual([['#4', 'Acme/demo · review required · 1 of 2 approvals']]);
});

// Whose turn a PR's state is follows the needs-you types' roles: as shipped, a conflict, failing checks, changes requested and approved are the author's, and new commits since your review and your review asked are yours on a PR you review.
const theirs = marked('8', 'Theirs to fix');
const yoursAgain = marked('9', 'Yours to review again');
const turns = {
  sessions: [theirs, yoursAgain],
  history: { [theirs.id]: [], [yoursAgain.id]: [] },
  pluginLinks: githubSaid({ [theirs.id]: [page(30)], [yoursAgain.id]: [page(31), page(30)] }, { [page(30)]: open({ role: 'reviewing', conflict: true, newCommits: false }), [page(31)]: open({ role: 'reviewing', newCommits: true }) }),
};

test("a PR whose state is the author's to act on keeps the accent and says who it waits on", async ({ app, page: on }) => {
  await app.boot(turns);
  await expect(mark(on, theirs.title)).toHaveAttribute('data-tooltip', '1 PR linked to this session — 1 waiting on the author — click to list them');
  expect((await lookOf(mark(on, theirs.title))).color).toBe(await token(on, '--accent'));
  await mark(on, theirs.title).click();
  expect(await lines(items(on))).toEqual([['#30', 'Acme/demo · reviewing · merge conflict · waiting on the author']]);
  expect(await dotColours(items(on))).toEqual([await token(on, '--accent')]);
});

test('a PR yours to review again takes the colour of the needs-you type that says so, on its mark and its dot, and follows a look set for that type', async ({ app, page: on }) => {
  await app.boot({ ...turns, settings: settingsFileWith('settings.json', { looks: { 'pr.new-commits': { colour: '#123456' } } }) });
  await expect(mark(on, yoursAgain.title)).toHaveAttribute('data-tooltip', '2 PRs linked to this session — 1 with new commits since your review — click to list them');
  expect((await lookOf(mark(on, yoursAgain.title))).color).toBe('rgb(18, 52, 86)');
  await mark(on, yoursAgain.title).click();
  expect(await lines(items(on))).toEqual([
    ['#31', 'Acme/demo · reviewing · new commits since your review'],
    ['#30', 'Acme/demo · reviewing · merge conflict · waiting on the author'],
  ]);
  expect(await dotColours(items(on))).toEqual(['rgb(18, 52, 86)', await token(on, '--accent')]);
  // The dot takes the look's colour alone: a needs-you look pulses, a PR's dot in a menu stays still.
  expect(await items(on).first().locator('.nudge').evaluate((dot) => getComputedStyle(dot).animationName)).toBe('none');
});

test('a PR you review that is ready to merge turns green once its type fires for reviewers too', async ({ app, page: on }) => {
  const approved = marked('a', 'Theirs approved');
  await app.boot({ sessions: [approved], history: { [approved.id]: [] }, pluginLinks: githubSaid({ [approved.id]: [page(32)] }, { [page(32)]: open({ role: 'reviewing', review: 'approved', approvals: 1 }) }) });
  await expect(mark(on, approved.title)).toHaveAttribute('data-tooltip', '1 PR linked to this session — 1 waiting on the author — click to list them');
  await app.settingsOnDisk(needsYouFile({ 'pr.approved': { roles: ['own', 'reviewing'] } }));
  await expect(mark(on, approved.title)).toHaveAttribute('data-tooltip', '1 PR linked to this session — 1 approved — click to list them');
  expect((await lookOf(mark(on, approved.title))).color).toBe(await token(on, '--ready'));
});

test('a PR with no status is listed by its number and repository alone, with a hollow dot', async ({ app, page: on }) => {
  await app.boot({ ...states, pluginLinks: githubSaid(linked, {}) });
  await mark(on, failing.title).click();
  await expect(items(on)).toHaveCount(2);
  expect(await lines(items(on))).toEqual([
    ['#12', 'Acme/demo'],
    ['#7', 'Acme/demo'],
  ]);
  await expect(items(on).locator('.nudge')).toHaveClass(['nudge single', 'nudge single']);
});

test('while the plugin could not ask GitHub, every PR is listed as one with no status, whatever it last knew', async ({ app, page: on }) => {
  await app.boot({ ...states, pluginLinks: githubSaid(linked, said, { problem: 'gh was not found' }) });
  await mark(on, failing.title).click();
  await expect(items(on)).toHaveCount(2);
  expect(await lines(items(on))).toEqual([
    ['#12', 'Acme/demo'],
    ['#7', 'Acme/demo'],
  ]);
  await expect(items(on).locator('.nudge')).toHaveClass(['nudge single', 'nudge single']);
});

const jan = { login: 'jan', name: 'Jan Jansen' };
const titled = marked('b', 'Titled PRs');
const longTitle = `A title long enough to wrap in a menu ${'that is at most 300px wide '.repeat(2)}`.trim();
const titledFixture = {
  sessions: [titled, none],
  history: { [titled.id]: [], [none.id]: [] },
  pluginLinks: githubSaid({ [titled.id]: [page(21), page(22)] }, { [page(21)]: open({ title: 'Scheduler tick per host' }), [page(22)]: { state: 'merged', role: 'reviewing', title: longTitle, author: jan } }),
};

test('a PR is listed by its number and title, a long one wrapping rather than cut, and one not yours by who opened it', async ({ app, page: on }) => {
  await app.boot(titledFixture);
  await mark(on, titled.title).click();
  await expect(items(on)).toHaveCount(2);
  expect(await lines(items(on))).toEqual([
    ['#21 · Scheduler tick per host', 'Acme/demo · review required'],
    [`#22 · ${longTitle}`, 'Acme/demo · by Jan Jansen · reviewing · merged'],
  ]);
  const cut = await items(on).evaluateAll((buttons) => buttons.flatMap((button) => [...button.querySelectorAll<HTMLElement>('.menu-item-label')]).filter((line) => line.scrollWidth > line.clientWidth).length);
  expect(cut).toBe(0);
  const heights = await items(on).locator('.menu-item-label').evaluateAll((labels) => labels.map((label) => label.getBoundingClientRect().height));
  // The long title takes more than the one line the short one does.
  expect(heights[1]).toBeGreaterThan(1.5 * heights[0]);
});

test("typing words of a linked PR's title finds its session", async ({ app, page: on }) => {
  await app.boot(titledFixture);
  await expect(row(on, none.title)).toBeVisible();
  await on.locator('#filter-toggle').click();
  await on.locator('#search').fill('tick per host');
  await expect(row(on, none.title)).toBeHidden();
  await expect(row(on, titled.title)).toBeVisible();
});
