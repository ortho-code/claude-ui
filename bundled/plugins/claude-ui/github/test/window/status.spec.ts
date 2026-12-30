import type { Locator, Page } from '@playwright/test';
import type { PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';
import { expect, rowMark, session, tab, test, token, type ExperimentalBoot } from '@ortho-code/claude-ui-plugin-kit/window/experimental';
import { PR } from '../../session-links';
import type { OpenStatus, Status } from '../../status';
import { readPrPlugins, said } from '../said';

// Each PR in a list says what GitHub said of it on the line under it: its repository, whose it is, its state and when it got there, and its approvals against its repository's number.
let pullRequests: PluginRead;
let github: PluginRead;
test.beforeAll(async () => {
  ({ pullRequests, github } = await readPrPlugins());
});

const page = (number: number): string => `https://github.com/acme/demo/pull/${number}`;
const open = (over: Partial<OpenStatus> = {}): Status => ({ state: 'open', role: 'own', draft: false, review: 'review-required', checks: 'passed', conflict: false, approvals: 0, newCommits: false, reviewAsked: false, changesRequested: [], ...over });

const failing = session({ id: '00000000-0000-4000-8000-0000000000f1', title: 'Failing beside merged' });
const ready = session({ id: '00000000-0000-4000-8000-0000000000f3', title: 'Ready to merge' });
const linked = { [failing.id]: [page(12), page(7)], [ready.id]: [page(4)] };
const statuses: Record<string, Status> = { [page(12)]: open({ checks: 'failed' }), [page(7)]: { state: 'merged', role: 'own' }, [page(4)]: open({ review: 'approved', approvals: 1 }) };
const sessions = [failing, ready];
const boot = (run = said(linked, statuses)): ExperimentalBoot => ({ plugins: [pullRequests, github], runs: { [github.name]: run }, sessions, history: Object.fromEntries(sessions.map((s) => [s.id, []])) });
const mark = (on: Page, title: string): Locator => rowMark(on, title, PR);

const items = (on: Page, menu = '.kebab-menu'): Locator => on.locator(`${menu} button`);
const dotColours = (list: Locator): Promise<string[]> => list.locator('.nudge').evaluateAll((dots) => dots.map((dot) => getComputedStyle(dot).backgroundColor));
/** Each item's two lines: the PR's reference, and what is said of it under it, null where nothing is. */
const lines = (list: Locator): Promise<[string | null, string | null][]> =>
  list.evaluateAll((buttons) => buttons.map((button) => [button.querySelector('.menu-item-label')?.textContent ?? null, button.querySelector('.menu-item-detail')?.textContent ?? null]));

test("each PR in a mark's list and in a tab's options says its repository and state on a line under it, led by a dot in its own ink", async ({ app, page: on }) => {
  await app.boot({ ...boot(), openSessions: [failing.id] });
  await mark(on, failing.title).click();
  await expect(items(on)).toHaveCount(2);
  expect(await lines(items(on))).toEqual([
    ['#12', 'acme/demo · checks failed'],
    ['#7', 'acme/demo · merged'],
  ]);
  expect(await dotColours(items(on))).toEqual([await token(on, '--failed'), await token(on, '--muted')]);
  await mark(on, failing.title).click();

  await tab(on, failing.title).locator('.tab-kebab').click();
  await on.locator('.kebab-menu button', { hasText: 'PRs (2)' }).click();
  const submenu = items(on, '.kebab-menu.submenu');
  await expect(submenu).toHaveCount(2);
  expect(await lines(submenu)).toEqual([
    ['#12', 'acme/demo · checks failed'],
    ['#7', 'acme/demo · merged'],
  ]);
});

test('each PR in a list says when it merged or closed, and since when an open one is open, where GitHub said so', async ({ app, page: on }) => {
  await on.clock.setFixedTime(new Date(2026, 10, 12, 15, 0));
  const dated = session({ id: '00000000-0000-4000-8000-0000000000f7', title: 'Dated PRs' });
  const datedSaid: Record<string, Status> = {
    [page(21)]: { state: 'merged', role: 'own', openedAt: '2026-11-02T09:00:00Z', settledAt: '2026-11-09T13:02:00Z' },
    [page(22)]: open({ openedAt: '2026-11-10T07:30:00Z' }),
    [page(23)]: { state: 'closed', role: 'own' },
  };
  await app.boot({ plugins: [pullRequests, github], runs: { [github.name]: said({ [dated.id]: [page(21), page(22), page(23)] }, datedSaid) }, sessions: [dated], history: { [dated.id]: [] } });
  await mark(on, dated.title).click();
  await expect(items(on)).toHaveCount(3);
  // The window's time zone is Amsterdam's, an hour past UTC in November.
  expect(await lines(items(on))).toEqual([
    ['#21', 'acme/demo · merged ma 9 nov, 14:02'],
    ['#22', 'acme/demo · review required · open since di 10 nov, 08:30'],
    ['#23', 'acme/demo · closed'],
  ]);
});

test("a PR's list item names someone else's PR by your role, and counts an open PR's approvals against its repository's number", async ({ app, page: on }) => {
  const theirs = session({ id: '00000000-0000-4000-8000-0000000000f6', title: 'Reviewing theirs' });
  const run = said({ ...linked, [theirs.id]: [page(9), page(10)] }, { ...statuses, [page(9)]: open({ role: 'reviewing', review: 'changes-requested', approvals: 1 }), [page(10)]: { state: 'merged', role: 'other' } }, { approvals: { 'acme/demo': 2 } });
  await app.boot({ ...boot(run), sessions: [...sessions, theirs], history: Object.fromEntries([...sessions, theirs].map((s) => [s.id, []])) });
  await mark(on, theirs.title).click();
  await expect(items(on)).toHaveCount(2);
  expect(await lines(items(on))).toEqual([
    ['#9', 'acme/demo · reviewing · changes requested · waiting on the author · 1 of 2 approvals'],
    ['#10', 'acme/demo · someone else’s · merged'],
  ]);
  await mark(on, theirs.title).click();

  // GitHub calls #4 approved, but its repository needs two approvals and it has one, so it awaits review in the accent.
  await expect(mark(on, ready.title)).toHaveAttribute('data-tooltip', '1 PR linked to this session — 1 awaiting review — click to list them');
  await mark(on, ready.title).click();
  await expect(items(on)).toHaveCount(1);
  expect(await lines(items(on))).toEqual([['#4', 'acme/demo · review required · 1 of 2 approvals']]);
});

test('a PR GitHub said nothing of is listed by its number and repository alone, with a hollow dot', async ({ app, page: on }) => {
  await app.boot(boot(said(linked, {})));
  await mark(on, failing.title).click();
  await expect(items(on)).toHaveCount(2);
  expect(await lines(items(on))).toEqual([
    ['#12', 'acme/demo'],
    ['#7', 'acme/demo'],
  ]);
  await expect(items(on).locator('.nudge')).toHaveClass(['nudge single', 'nudge single']);
});

test('while the plugin could not ask GitHub, every PR is listed by its number and repository alone, whatever it last knew', async ({ app, page: on }) => {
  await app.boot(boot(said(linked, statuses, { problem: 'gh was not found' })));
  await expect(mark(on, failing.title)).toHaveAttribute('data-tooltip', '2 PRs linked to this session — no status: gh was not found — click to list them');
  await mark(on, failing.title).click();
  expect(await lines(items(on))).toEqual([
    ['#12', 'acme/demo'],
    ['#7', 'acme/demo'],
  ]);
});

test('a PR is listed by its number and title, and one not yours by who opened it', async ({ app, page: on }) => {
  const titled = session({ id: '00000000-0000-4000-8000-0000000000fb', title: 'Titled PRs' });
  const run = said({ [titled.id]: [page(21), page(22)] }, { [page(21)]: open({ title: 'Scheduler tick per host' }), [page(22)]: { state: 'merged', role: 'reviewing', title: 'Old fix', author: { login: 'acme-dev', name: 'Acme Developer' } } });
  await app.boot({ plugins: [pullRequests, github], runs: { [github.name]: run }, sessions: [titled], history: { [titled.id]: [] } });
  await mark(on, titled.title).click();
  expect(await lines(items(on))).toEqual([
    ['#21 · Scheduler tick per host', 'acme/demo · review required'],
    ['#22 · Old fix', 'acme/demo · by Acme Developer · reviewing · merged'],
  ]);
});
