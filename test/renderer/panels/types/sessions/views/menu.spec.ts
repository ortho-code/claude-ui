import { PROJECT, session, settingsFileWith } from '../../../../support/fixture';
import { expect, test } from '../../../../support/harness';
import { menuItem, pickView, viewMenu } from '../../../../support/window';

// The view menu (docs/architecture/session-list.md § Views with sections): the session list shows the view picked there, every view in force that is on listed by its order, the app's and yours, with Hide this view and Open views folder after them.
const asking = session({ id: '00000000-0000-4000-8000-0000000000b1', title: 'Asks for you' });
const quiet = session({ id: '00000000-0000-4000-8000-0000000000b2', title: 'Quiet' });
const fixture = { sessions: [asking, quiet], activeProject: PROJECT, statuses: { [asking.id]: 'waiting' }, history: { [asking.id]: [], [quiet.id]: [] } };
const pinned = { id: 'pinned', name: 'Pinned', query: 'is:pinned', groupBy: 'none', sort: 'activity', order: 15 };
const items = (page: import('@playwright/test').Page): import('@playwright/test').Locator => page.locator('.kebab-menu:not(.submenu) button.menu-row');

test('lists every view that is on by its order, yours among them, then Hide this view and Open views folder; the button names the view on show', async ({ app, page }) => {
  await app.boot({ ...fixture, yourViews: [{ name: 'pinned.jsonc', json: pinned }] });
  await expect(viewMenu(page)).toHaveText('Everything');
  await viewMenu(page).click();
  await expect(items(page)).toHaveText(['Everything', 'Pinned', 'Recent', 'Finished', 'Review', 'Now', 'Hide this view', 'Open views folder']);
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

test('Hide this view switches the view on show off in settings.json and shows the first view left', async ({ app, page }) => {
  await app.boot(fixture);
  await pickView(page, 'Recent');
  await viewMenu(page).click();
  await menuItem(page, 'Hide this view').click();
  await expect.poll(() => app.calls('setSettings')).toEqual([[{ views: { recent: { enabled: false } } }]]);
  await expect(viewMenu(page)).toHaveText('Everything');
  await viewMenu(page).click();
  await expect(items(page)).toHaveText(['Everything', 'Finished', 'Review', 'Now', 'Hide this view', 'Open views folder']);
});

test('Hide this view is unavailable on a view of yours, which its own file switches off', async ({ app, page }) => {
  await app.boot({ ...fixture, settings: settingsFileWith('settings.json', { unavailableItems: 'dim' }), yourViews: [{ name: 'pinned.jsonc', json: pinned }] });
  await pickView(page, 'Pinned');
  await viewMenu(page).click();
  await expect(menuItem(page, 'Hide this view')).toHaveAttribute('data-tooltip', 'A view of yours is switched off with "enabled": false in its own file');
});

test('Hide this view is unavailable while views in settings.json has a mistake, which a write would put over whole', async ({ app, page }) => {
  await app.boot({ ...fixture, settings: settingsFileWith('settings.json', { unavailableItems: 'dim', views: { recent: { query: 'is:pin' }, finished: { enabled: false } } }) });
  await viewMenu(page).click();
  await expect(menuItem(page, 'Hide this view')).toHaveAttribute('data-tooltip', '"views" in settings.json has a mistake, which Settings names; mend it first');
});

test('Open views folder opens the config folder’s views/', async ({ app, page }) => {
  await app.boot(fixture);
  await viewMenu(page).click();
  await menuItem(page, 'Open views folder').click();
  await expect.poll(() => app.calls('openFolder')).toEqual([['views']]);
});
