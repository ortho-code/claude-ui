import { PROJECT, session } from '../../../../support/fixture';
import { withLayout } from '../../../layout/layout';
import { expect, test } from '../../../../support/harness';
import { menuItem, pickView, viewMenu } from '../../../../support/window';

// The view menu (docs/architecture/session-list.md § Recent): the session list shows the view picked there, the views its panel's `views` option lists in that order, or without it every view in force, the app's then yours, with Open plugins folder after them.
const asking = session({ id: '00000000-0000-4000-8000-0000000000b1', title: 'Asks for you' });
const quiet = session({ id: '00000000-0000-4000-8000-0000000000b2', title: 'Quiet' });
const fixture = { sessions: [asking, quiet], activeProject: PROJECT, statuses: { [asking.id]: 'waiting' }, history: { [asking.id]: [], [quiet.id]: [] } };
const pinned = { id: 'pinned', name: 'Pinned', query: 'is:pinned', groupBy: 'none', sort: 'activity' };
const items = (page: import('@playwright/test').Page): import('@playwright/test').Locator => page.locator('.kebab-menu:not(.submenu) button.menu-row');

/** A layout whose sessions panel has `entry` besides its id and type. */
const sidebarWith = (entry: object): object => ({ version: 2, root: { id: 'window', columns: [{ id: 'sidebar', size: '320px', panels: [{ id: 'sessions', type: 'sessions', ...entry }] }, { id: 'claude', panels: [{ id: 'cli', type: 'claude' }] }] } });

test("without its panel's views option it lists every view, the app's then yours, then Open plugins folder; the button names the view on show", async ({ app, page }) => {
  await app.boot({ ...fixture, yourViews: [{ name: 'pinned.jsonc', json: pinned }] });
  await expect(viewMenu(page)).toHaveText('Unfinished');
  await viewMenu(page).click();
  await expect(items(page)).toHaveText(['Unfinished', 'Everything', 'Recent', 'Finished', 'Review', 'Now', 'Pinned', 'Open plugins folder']);
});

test("with its panel's views option it lists those views in that order, starts on the first, and names an id no view has", async ({ app, page }) => {
  await app.boot({ ...withLayout(sidebarWith({ options: { views: ['now', 'pinned', 'everything', 'newest'] } })), ...fixture, yourViews: [{ name: 'pinned.jsonc', json: pinned }] });
  await expect(viewMenu(page)).toHaveText('Now');
  await expect(page.getByText('sessions: views names "newest", which no view has; Settings → Sessions lists the views.')).toBeVisible();
  await viewMenu(page).click();
  await expect(items(page)).toHaveText(['Now', 'Pinned', 'Everything', 'newest', 'Open plugins folder']);
  await expect(menuItem(page, 'newest')).toHaveAttribute('data-tooltip', 'views names "newest", which no view has; Settings → Sessions lists the views.');
});

test("a plugin's view is offered after the app's by its plugin's name, and one of a plugin switched off is named with why", async ({ app, page }) => {
  await app.boot({
    ...withLayout(sidebarWith({ options: { views: ['acme/tools/pinned', 'acme/old/due', 'now'] } })),
    ...fixture,
    pluginViews: { 'acme/tools': [{ name: 'views/pinned.jsonc', json: pinned }] },
    pluginsOff: ['acme/old'],
  });
  const why = 'views names "acme/old/due", a view of acme/old, which is not in force: it is switched off in the settings.';
  await expect(page.getByText(`sessions: ${why}`)).toBeVisible();
  await viewMenu(page).click();
  await expect(items(page)).toHaveText(['Pinned', 'Now', 'acme/old/due', 'Open plugins folder']);
  await expect(menuItem(page, 'acme/old/due')).toHaveAttribute('data-tooltip', why);
});

test("a pick its panel's views option no longer lists shows the first it lists", async ({ app, page }) => {
  await app.boot({ ...withLayout(sidebarWith({ options: { views: ['recent', 'finished'] } }), { sessions: { view: 'review' } }), ...fixture });
  await expect(viewMenu(page)).toHaveText('Recent');
});

test('a view picked with sections draws them in the list, each under its heading', async ({ app, page }) => {
  await app.boot(fixture);
  await pickView(page, 'Now');
  await expect(viewMenu(page)).toHaveText('Now');
  await expect(page.locator('#sessions .flat-section > .section-heading .label')).toHaveText(['Running', 'Needs you', 'Elsewhere', 'Not now']);
  await expect(page.locator('#sessions .flat-section', { has: page.locator('.section-heading .label', { hasText: /^Needs you$/ }) }).locator('.session .card-title')).toHaveText([asking.title]);
});

test('a view of yours is picked like any other, and lists what its query holds', async ({ app, page }) => {
  await app.boot({ ...fixture, pinned: [quiet.id], yourViews: [{ name: 'pinned.jsonc', json: pinned }] });
  await pickView(page, 'Pinned');
  await expect(page.locator('#sessions .session .card-title')).toHaveText([quiet.title]);
});

test('Open plugins folder opens the config folder’s plugins/, where a view of your own goes', async ({ app, page }) => {
  await app.boot(fixture);
  await viewMenu(page).click();
  await menuItem(page, 'Open plugins folder').click();
  await expect.poll(() => app.calls('openFolder')).toEqual([['plugins']]);
});

test('the views read from views/ are named in a note saying the folder is going, and a plugin’s are not', async ({ app, page }) => {
  await app.boot({ ...fixture, yourViews: [{ name: 'pinned.jsonc', json: pinned }, { name: 'later.jsonc', json: { ...pinned, id: 'later', name: 'Later' } }], pluginViews: { 'acme/tools': [{ name: 'due.jsonc', json: { ...pinned, id: 'due' } }] } });
  await expect(page.getByText('sessions: views/ still works but is going: move later and pinned each into a plugin, list it in that plugin’s views, and name it <vendor>/<plugin>/<name> in the layout.')).toBeVisible();
});

test('no note says views/ is going while nothing is read from it', async ({ app, page }) => {
  await app.boot({ ...fixture, pluginViews: { 'acme/tools': [{ name: 'due.jsonc', json: { ...pinned, id: 'due' } }] } });
  await expect(viewMenu(page)).toHaveText('Unfinished');
  await expect(page.getByText('views/ still works')).toHaveCount(0);
});

test("a views option that lists no view in force, or none at all, offers every view, so the list is never empty", async ({ app, page }) => {
  await app.boot({ ...withLayout(sidebarWith({ options: { views: ['newest'] } })), ...fixture });
  await viewMenu(page).click();
  await expect(items(page)).toHaveText(['Unfinished', 'Everything', 'Recent', 'Finished', 'Review', 'Now', 'newest', 'Open plugins folder']);
  await page.keyboard.press('Escape');
  await app.boot({ ...withLayout(sidebarWith({ options: { views: [] } })), ...fixture });
  await viewMenu(page).click();
  await expect(items(page)).toHaveText(['Unfinished', 'Everything', 'Recent', 'Finished', 'Review', 'Now', 'views', 'Open plugins folder']);
  await expect(menuItem(page, 'views')).toHaveAttribute('data-tooltip', 'views is empty.');
});
