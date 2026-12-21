import { listsViews, PROJECT, session } from '../../../../support/fixture';
import { withLayout } from '../../../layout/layout';
import { expect, test } from '../../../../support/harness';
import { menuItem, pickView, viewMenu } from '../../../../support/window';

// The view menu (docs/architecture/session-list.md § Recent): the session list shows the view picked there, the views its panel's `views` option lists in that order, or without it every view in force, the app's, then yours, then the plugins', with Open plugins folder after them.
const asking = session({ id: '00000000-0000-4000-8000-0000000000b1', title: 'Asks for you' });
const quiet = session({ id: '00000000-0000-4000-8000-0000000000b2', title: 'Quiet' });
const fixture = { sessions: [asking, quiet], activeProject: PROJECT, statuses: { [asking.id]: 'waiting' }, history: { [asking.id]: [], [quiet.id]: [] }, pluginViews: listsViews() };
const worktrees = { id: 'worktrees', name: 'Worktrees', query: 'is:worktree', groupBy: 'none', sort: 'activity' };
const items = (page: import('@playwright/test').Page): import('@playwright/test').Locator => page.locator('.kebab-menu:not(.submenu) button.menu-row');

/** A layout whose sessions panel has `entry` besides its id and type. */
const sidebarWith = (entry: object): object => ({ version: 2, root: { id: 'window', columns: [{ id: 'sidebar', size: '320px', panels: [{ id: 'sessions', type: 'sessions', ...entry }] }, { id: 'claude', panels: [{ id: 'cli', type: 'claude' }] }] } });

test("without its panel's views option it lists every view, the app's, then yours, then the plugins', then Open plugins folder; the button names the view on show", async ({ app, page }) => {
  await app.boot({ ...fixture, yourViews: [{ name: 'worktrees.jsonc', json: worktrees }] });
  await expect(viewMenu(page)).toHaveText('Everything');
  await viewMenu(page).click();
  await expect(items(page)).toHaveText(['Everything', 'Worktrees', 'Open', 'Done', 'Flat', 'Split', 'Open plugins folder']);
});

test("with its panel's views option it lists those views in that order, starts on the first, and names an id no view has", async ({ app, page }) => {
  await app.boot({ ...withLayout(sidebarWith({ options: { views: ['acme/lists/split', 'worktrees', 'everything', 'newest'] } })), ...fixture, yourViews: [{ name: 'worktrees.jsonc', json: worktrees }] });
  await expect(viewMenu(page)).toHaveText('Split');
  await expect(page.getByText('sessions: views names "newest", which no view has; Settings → Sessions lists the views.')).toBeVisible();
  await viewMenu(page).click();
  await expect(items(page)).toHaveText(['Split', 'Worktrees', 'Everything', 'newest', 'Open plugins folder']);
  await expect(menuItem(page, 'newest')).toHaveAttribute('data-tooltip', 'views names "newest", which no view has; Settings → Sessions lists the views.');
});

test("a plugin's view is offered after the app's by its plugin's name, and one of a plugin switched off is named with why", async ({ app, page }) => {
  await app.boot({
    ...withLayout(sidebarWith({ options: { views: ['acme/tools/worktrees', 'acme/old/due', 'everything'] } })),
    ...fixture,
    pluginViews: { 'acme/tools': [{ name: 'views/worktrees.jsonc', json: worktrees }] },
    pluginsOff: ['acme/old'],
  });
  const why = 'views names "acme/old/due", a view of acme/old, which is not in force: it is switched off in the settings.';
  await expect(page.getByText(`sessions: ${why}`)).toBeVisible();
  await viewMenu(page).click();
  await expect(items(page)).toHaveText(['Worktrees', 'Everything', 'acme/old/due', 'Open plugins folder']);
  await expect(menuItem(page, 'acme/old/due')).toHaveAttribute('data-tooltip', why);
});

test("a pick its panel's views option no longer lists shows the first it lists", async ({ app, page }) => {
  await app.boot({ ...withLayout(sidebarWith({ options: { views: ['acme/lists/flat', 'acme/lists/done'] } }), { sessions: { view: 'acme/lists/open' } }), ...fixture });
  await expect(viewMenu(page)).toHaveText('Flat');
});

test('a view picked with sections draws them in the list, each under its heading', async ({ app, page }) => {
  await app.boot(fixture);
  await pickView(page, 'Split');
  await expect(viewMenu(page)).toHaveText('Split');
  await expect(page.locator('#sessions .flat-section > .section-heading .label')).toHaveText(['Asking', 'The rest']);
  await expect(page.locator('#sessions .flat-section', { has: page.locator('.section-heading .label', { hasText: /^Asking$/ }) }).locator('.session .card-title')).toHaveText([asking.title]);
});

test('a view of yours is picked like any other, and lists what its query holds', async ({ app, page }) => {
  await app.boot({ ...fixture, sessions: [asking, { ...quiet, worktree: 'feature-x' }], yourViews: [{ name: 'worktrees.jsonc', json: worktrees }] });
  await pickView(page, 'Worktrees');
  await expect(page.locator('#sessions .session .card-title')).toHaveText([quiet.title]);
});

test('Open plugins folder opens the config folder’s plugins/, where a view of your own goes', async ({ app, page }) => {
  await app.boot(fixture);
  await viewMenu(page).click();
  await menuItem(page, 'Open plugins folder').click();
  await expect.poll(() => app.calls('openFolder')).toEqual([['plugins']]);
});

test('the views read from views/ are named in a note saying the folder is going, and a plugin’s are not', async ({ app, page }) => {
  await app.boot({ ...fixture, yourViews: [{ name: 'worktrees.jsonc', json: worktrees }, { name: 'later.jsonc', json: { ...worktrees, id: 'later', name: 'Later' } }], pluginViews: { 'acme/tools': [{ name: 'due.jsonc', json: { ...worktrees, id: 'due' } }] } });
  await expect(page.getByText('sessions: views/ still works but is going: move later and worktrees each into a plugin, list it in that plugin’s views, and name it <vendor>/<plugin>/<name> in the layout.')).toBeVisible();
});

test('no note says views/ is going while nothing is read from it', async ({ app, page }) => {
  await app.boot({ ...fixture, pluginViews: { 'acme/tools': [{ name: 'due.jsonc', json: { ...worktrees, id: 'due' } }] } });
  await expect(viewMenu(page)).toHaveText('Everything');
  await expect(page.getByText('views/ still works')).toHaveCount(0);
});

test("a views option that lists no view in force, or none at all, offers every view, so the list is never empty", async ({ app, page }) => {
  await app.boot({ ...withLayout(sidebarWith({ options: { views: ['newest'] } })), ...fixture });
  await viewMenu(page).click();
  await expect(items(page)).toHaveText(['Everything', 'Open', 'Done', 'Flat', 'Split', 'newest', 'Open plugins folder']);
  await page.keyboard.press('Escape');
  await app.boot({ ...withLayout(sidebarWith({ options: { views: [] } })), ...fixture });
  await viewMenu(page).click();
  await expect(items(page)).toHaveText(['Everything', 'Open', 'Done', 'Flat', 'Split', 'views', 'Open plugins folder']);
  await expect(menuItem(page, 'views')).toHaveAttribute('data-tooltip', 'views is empty.');
});
