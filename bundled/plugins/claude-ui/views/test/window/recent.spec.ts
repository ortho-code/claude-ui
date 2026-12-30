import type { Locator, Page } from '@playwright/test';
import type { PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';
import { arranged, chooseProject, expect, HOME, keptChanges, pickView, PROJECT, row, rows, session, shelvesPlugin, tabBarGroup, tabBarProject, test, viewMenu, withLayout, type ExperimentalApp, type ExperimentalBoot } from '@ortho-code/claude-ui-plugin-kit/window/experimental';
import { PINS, pinsOf, readWithTasks } from '../tasks';

// Recent (docs/architecture/session-list.md § Recent): every session in the switcher's scope, flat, last worked on first, pins not floated, each row led by its group and in All its project; the choice is the sessions panel's view, kept on this machine.
const OTHER = `${HOME}/projects/other`;
const MINUTE = 60_000;
const NOW = Date.parse('2026-09-30T09:00:00.000Z');
const ago = (minutes: number): string => new Date(NOW - minutes * MINUTE).toISOString();
const id = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const pinnedOld = session({ id: id(1), title: 'Pinned old', lastActivity: ago(90) });
const grouped = session({ id: id(2), title: 'In a group', lastActivity: ago(30) });
const loose = session({ id: id(3), title: 'Loose', lastActivity: ago(60) });
const elsewhere = session({ id: id(4), title: 'Elsewhere', cwd: OTHER, repoRoot: OTHER, lastActivity: ago(10) });
let views: PluginRead;
let pins: PluginRead;
let setAside: PluginRead;
let shelves: PluginRead;
test.beforeAll(async () => {
  ({ views, pins, setAside } = await readWithTasks());
  shelves = await shelvesPlugin();
});
/** `Pinned old` pinned, and the sessions `ids` on the shelf Work, of the kit's stand-in for a grouping. */
const onWork = (...ids: string[]): ReturnType<typeof arranged> => {
  const work = arranged({ shelves: [{ id: 'g-work', name: 'Work', project: PROJECT }], on: Object.fromEntries(ids.map((each) => [each, 'g-work'])) });
  return { ...work, sessionData: { ...work.sessionData, ...pinsOf(pinnedOld.id).sessionData } };
};
const fixture = {
  sessions: [elsewhere, grouped, loose, pinnedOld],
  projectOrder: [PROJECT, OTHER],
  activeProject: PROJECT,
  ...onWork(grouped.id),
};
/** This plugin in force, with `fixture` and `more`. */
const withViews = (more: Partial<ExperimentalBoot> = {}): ExperimentalBoot => ({ plugins: [views, pins, setAside, shelves], ...fixture, ...more });
/** The ids of the views the session list offers with this plugin in force, in its order, as a note lists them. */
const OFFERED = 'claude-ui/views/unfinished, claude-ui/views/recent, claude-ui/views/finished, claude-ui/views/now, everything';

const order = (page: Page): Promise<string[]> => rows(page).locator('.card-title').allTextContents();
const meta = (page: Page, title: string): Locator => row(page, title).locator('.meta-text');
const SIDEBAR_LAYOUT = (entry: object = {}): object => ({ version: 2, root: { id: 'window', columns: [{ id: 'sidebar', size: '320px', panels: [{ id: 'sessions', type: 'sessions', ...entry }] }, { id: 'claude', panels: [{ id: 'cli', type: 'claude' }] }] } });

async function boot(app: ExperimentalApp, page: Page, more: Partial<ExperimentalBoot> = {}): Promise<void> {
  await page.clock.install({ time: NOW });
  await app.boot(withViews(more));
}

test('the switch shows Grouped on show; Recent draws every session in scope flat, newest first, pins not floated, each row led by its group', async ({ app, page }) => {
  await boot(app, page);
  await expect(viewMenu(page)).toHaveText('Unfinished');
  // Grouped: the group's rows first, then the loose ones, the pin floated among those.
  await expect.poll(() => order(page)).toEqual([grouped.title, pinnedOld.title, loose.title]);

  await pickView(page, 'Recent');
  await expect(viewMenu(page)).toHaveText('Recent');
  await expect.poll(() => order(page)).toEqual([grouped.title, loose.title, pinnedOld.title]);
  await expect(page.locator('#sessions .section-heading')).toHaveCount(0);
  await expect(meta(page, grouped.title)).toHaveText('Work · 30 min ago · Opus 5.5');
  await expect(meta(page, loose.title)).toHaveText('1 h ago · Opus 5.5');
});

test('with the pins plugin switched off, Unfinished still reads and draws, floating nothing, and no star shows', async ({ app, page }) => {
  await boot(app, page, { plugins: [views, setAside, shelves], pluginsOff: [PINS] });
  await expect(viewMenu(page)).toHaveText('Unfinished');
  await expect.poll(() => order(page)).toEqual([grouped.title, loose.title, pinnedOld.title]);
  await expect(page.locator('.claude-ui--pins--pin-badge')).toHaveCount(0);
});

test('in All, Recent leads each row with its project too, and the choice holds across a switch of project', async ({ app, page }) => {
  await boot(app, page, { activeProject: null });
  await pickView(page, 'Recent');
  await expect.poll(() => order(page)).toEqual([elsewhere.title, grouped.title, loose.title, pinnedOld.title]);
  await expect(meta(page, elsewhere.title)).toHaveText('other · 10 min ago · Opus 5.5');
  await expect(meta(page, grouped.title)).toHaveText('demo › Work · 30 min ago · Opus 5.5');

  await chooseProject(page, 'other');
  await expect(viewMenu(page)).toHaveText('Recent');
  await expect.poll(() => order(page)).toEqual([elsewhere.title]);
  await expect(meta(page, elsewhere.title)).toHaveText('10 min ago · Opus 5.5');
});

test('the filter narrows Recent, and its count says so', async ({ app, page }) => {
  await boot(app, page);
  await pickView(page, 'Recent');
  await page.locator('#search').fill('loose');
  await expect.poll(() => order(page)).toEqual([loose.title]);
  await expect(page.locator('#filter-status')).toContainText('1 of 3');
});

test('with every session finished, Recent says so in place of its rows, in a project and in All', async ({ app, page }) => {
  const finished = Object.fromEntries(fixture.sessions.map((s) => [s.id, NOW - MINUTE]));
  await boot(app, page, { finished: finished });
  await pickView(page, 'Recent');
  await expect(page.locator('#sessions .empty-message')).toHaveText('All 3 sessions here are finished.');
  await chooseProject(page, 'All');
  await expect(page.locator('#sessions .empty-message')).toHaveText('All 4 sessions here are finished.');
});

test('collapse-all is unavailable in Recent', async ({ app, page }) => {
  await boot(app, page);
  await pickView(page, 'Recent');
  await expect(page.locator('#collapse-toggle')).toHaveClass(/unavailable/);
  await expect(page.locator('#collapse-toggle')).toHaveAttribute('data-tooltip', 'Recent has no projects or groups to fold.');
});

test('selecting several in Recent: Select… then a Shift+press ticks a run, and switching to Grouped keeps the ticks', async ({ app, page }) => {
  await boot(app, page);
  await pickView(page, 'Recent');
  await row(page, grouped.title).locator('.kebab').click();
  await page.locator('.kebab-menu').getByText('Select…').click();
  await row(page, pinnedOld.title).click({ modifiers: ['Shift'] });
  await expect(page.locator('#sessions .session .tick[aria-checked="true"]')).toHaveCount(3);
  await pickView(page, 'Unfinished');
  await expect(page.locator('#sessions .session .tick[aria-checked="true"]')).toHaveCount(3);
});

test('a pick is kept as the sessions panel’s view, and a layout entry naming Recent starts the list on it', async ({ app, page }) => {
  await page.clock.install({ time: NOW });
  await app.boot({ ...withLayout(SIDEBAR_LAYOUT({ view: 'claude-ui/views/recent' })), ...withViews() });
  await expect(viewMenu(page)).toHaveText('Recent');
  await expect.poll(() => order(page)).toEqual([grouped.title, loose.title, pinnedOld.title]);

  await pickView(page, 'Unfinished');
  await expect.poll(() => keptChanges(app)).toContainEqual({ id: 'sessions', field: 'view', value: 'claude-ui/views/unfinished' });
});

test('a layout entry naming Recent by the id the app gave it starts the list on it, says the id it has now, and keeps no pick in its place', async ({ app, page }) => {
  await page.clock.install({ time: NOW });
  await app.boot({ ...withLayout(SIDEBAR_LAYOUT({ view: 'recent' })), ...withViews() });
  await expect(viewMenu(page)).toHaveText('Recent');
  await expect(page.getByText('view on sessions names "recent" by the id the app gave it, which still works but is going: name it "claude-ui/views/recent" in the layout.')).toBeVisible();
  expect((await keptChanges(app)).filter((change) => change.id === 'sessions' && change.field === 'view')).toEqual([]);
});


test('a pick kept in the app’s file beside the layout starts the next launch on Recent', async ({ app, page }) => {
  await page.clock.install({ time: NOW });
  await app.boot({ ...withLayout(SIDEBAR_LAYOUT(), { sessions: { view: 'claude-ui/views/recent' } }), ...withViews() });
  await expect(viewMenu(page)).toHaveText('Recent');
  await expect.poll(() => order(page)).toEqual([grouped.title, loose.title, pinnedOld.title]);
});

test('a pick an older build kept by the id the app gave Recent starts the next launch on it, and is kept again under the id it has now', async ({ app, page }) => {
  await page.clock.install({ time: NOW });
  await app.boot({ ...withLayout(SIDEBAR_LAYOUT(), { sessions: { view: 'recent' } }), ...withViews() });
  await expect(viewMenu(page)).toHaveText('Recent');
  await expect.poll(() => keptChanges(app)).toContainEqual({ id: 'sessions', field: 'view', value: 'claude-ui/views/recent' });
  await expect(page.getByText('by the id the app gave it')).toHaveCount(0);
});

test('a layout entry naming a view the session list does not offer shows Unfinished, and its group says why', async ({ app, page }) => {
  await page.clock.install({ time: NOW });
  await app.boot({ ...withLayout(SIDEBAR_LAYOUT({ view: 'newest' })), ...withViews() });
  await expect(viewMenu(page)).toHaveText('Unfinished');
  await expect(page.getByText(`view "newest" on sessions is not one of the views its list offers (${OFFERED}); its first is shown until another is picked.`)).toBeVisible();
});

test('a layout entry naming Grouped shows Unfinished with its note, and keeps no pick in its place, so a later edit of the entry still counts', async ({ app, page }) => {
  await page.clock.install({ time: NOW });
  await app.boot({ ...withLayout(SIDEBAR_LAYOUT({ view: 'grouped' })), ...withViews() });
  await expect(viewMenu(page)).toHaveText('Unfinished');
  await expect(page.getByText('view on sessions names "grouped" by the id the app gave it, which still works but is going: name it "claude-ui/views/unfinished" in the layout.')).toBeVisible();
  expect((await keptChanges(app)).filter((change) => change.id === 'sessions' && change.field === 'view')).toEqual([]);
});

test('a pick of Grouped kept from before views is read as Unfinished', async ({ app, page }) => {
  await page.clock.install({ time: NOW });
  await app.boot({ ...withLayout(SIDEBAR_LAYOUT(), { sessions: { view: 'grouped' } }), ...withViews() });
  await expect(viewMenu(page)).toHaveText('Unfinished');
  await expect(page.getByText('is not one of the views its list offers')).toHaveCount(0);
});

test('the same note when the session list mounts afresh, under an id the default layout does not use', async ({ app, page }) => {
  await page.clock.install({ time: NOW });
  const layout = { version: 2, root: { id: 'window', columns: [{ id: 'sidebar', size: '320px', panels: [{ id: 'list', type: 'sessions', view: 'newest' }] }, { id: 'claude', panels: [{ id: 'cli', type: 'claude' }] }] } };
  await app.boot({ ...withLayout(layout), ...withViews() });
  await expect(viewMenu(page)).toHaveText('Unfinished');
  await expect(page.getByText(`view "newest" on list is not one of the views its list offers (${OFFERED}); its first is shown until another is picked.`)).toBeVisible();
});

/** Press a tab-bar name and read, in the same step, the titles of the rows it flashed: the flash comes off on a timer. */
const flashedBy = (label: Locator): Promise<(string | null | undefined)[]> =>
  label.evaluate((el) => {
    (el as HTMLElement).click();
    return [...document.querySelectorAll<HTMLElement>('#sessions .session.flash')].map((r) => r.querySelector('.card-title')?.textContent);
  });

test("a tab bar group's name in Recent lands on the group's newest row and flashes it", async ({ app, page }) => {
  // An older session in the same group is drawn below its newest, and a newer one of the project outside it above, so landing on any row of the group, or on the project's newest, would not do.
  const olderInWork = session({ id: id(6), title: 'Older in the group', lastActivity: ago(120) });
  await boot(app, page, {
    sessions: [...fixture.sessions, olderInWork],
    openSessions: [olderInWork.id],
    ...onWork(loose.id, olderInWork.id),
  });
  await pickView(page, 'Recent');
  expect(await flashedBy(tabBarGroup(page, 'Work'))).toEqual([loose.title]);
});

test("a tab bar project's name in Recent lands on the project's newest row and flashes it", async ({ app, page }) => {
  await boot(app, page, { activeProject: null, openSessions: [loose.id] });
  await pickView(page, 'Recent');
  expect(await flashedBy(tabBarProject(page, 'demo'))).toEqual([grouped.title]);
});

test('a views option naming views by the ids the app gave them offers them by the ids they have now, and says so', async ({ app, page }) => {
  await page.clock.install({ time: NOW });
  await app.boot({ ...withLayout(SIDEBAR_LAYOUT({ options: { views: ['recent', 'everything', 'now'] } })), ...withViews() });
  await expect(viewMenu(page)).toHaveText('Recent');
  await expect(page.getByText('sessions: views names "recent" and "now" by the ids the app gave them, which still work but are going: name them "claude-ui/views/recent" and "claude-ui/views/now" in the layout.')).toBeVisible();
});
