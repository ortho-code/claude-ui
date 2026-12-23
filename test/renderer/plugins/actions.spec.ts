import type { Locator, Page } from '@playwright/test';
import { ACTIONS } from './actions';
import { allowClipboard, clipboardText } from '../support/clipboard';
import { DIMMED, PROJECT, session, settingsFileWith, startingOn } from '../support/fixture';
import { EDITOR_WINDOW, expect, TABS_WINDOW, test } from '../support/harness';
import { row, tab } from '../support/window';
import { bootList, row as listRow } from '../panels/types/list/list';

// A plugin's window code adds items to a session's menu, in the places it names among the app's own items, on every surface that builds the menu (docs/plugins.md § Actions on a session).

const fixing = session({ title: 'Fix the importer' });
const other = session({ id: '00000000-0000-4000-8000-0000000000c2', title: 'Other work' });
const setup = { sessions: [fixing, other], openSessions: [fixing.id], history: { [fixing.id]: [] }, groupState: { groups: [{ id: 'g-bugs', name: 'Bugs', repoRoot: PROJECT }], groupOf: {} }, pluginWindows: [ACTIONS] };

const menuItems = (page: Page): Locator => page.locator('.kebab-menu:not(.submenu) button.menu-row');
const rowMenu = async (page: Page, title: string): Promise<void> => row(page, title).locator('.session-kebab').click();
const pressed = (page: Page): Promise<string[]> => page.evaluate(() => (window as unknown as { acmePressed?: string[] }).acmePressed ?? []);

/** The menu of `fixing` on `surface`, its tab cold: the app's items with the plugin's after the app's of each place, `not-today` dimmed. */
const withActions = (surface: 'row' | 'tab' | 'panel'): string[] => [
  'Open',
  ...(surface === 'row' ? [] : ['Show in list']),
  'Fork this session',
  `Acme on ${surface}`,
  'New session from here',
  'Acme only here',
  'Mark as read',
  'Clear needs you',
  'Acme not today',
  'Move to group',
  'Make parent',
  'Attach to a parent',
  'Acme copy x',
  'Acme copy a',
  ...(surface === 'row' ? ['Select…'] : []),
  'Stop session',
  'Close tab',
  'Finished',
  'Acme leave',
];

test("a plugin loaded as the window starts adds its items to a session's menu on its row, after the app's own of each place, in the order it registered them", async ({ app, page }) => {
  await app.boot({ ...setup, settings: DIMMED });
  await rowMenu(page, fixing.title);
  await expect(menuItems(page)).toHaveText(withActions('row'));
});

test("the same items sit in the same places on the session's tab, told it is the tab", async ({ app, page }) => {
  await app.boot({ ...setup, settings: DIMMED });
  await tab(page, fixing.title).locator('.tab-kebab').click();
  await expect(menuItems(page)).toHaveText(withActions('tab'));
});

test("the same items sit in the same places on a list panel's row naming the session, told it is a panel's", async ({ app, page }) => {
  await bootList(app, page, { version: 1, sections: [{ items: [{ key: 'r', text: 'The row', session: fixing.id }] }] }, { more: { ...setup, settings: DIMMED } });
  await listRow(page, 'The row').locator('.list-kebab').click();
  await expect(menuItems(page)).toHaveText(withActions('panel'));
});

test('an item the action leaves out for a session is left out of that session’s menu alone', async ({ app, page }) => {
  await app.boot(setup);
  await rowMenu(page, other.title);
  await expect(menuItems(page).filter({ hasText: 'Acme on row' })).toHaveCount(1);
  await expect(menuItems(page).filter({ hasText: 'Acme only here' })).toHaveCount(0);
});

test('an unavailable item is left out while unavailableItems hides, as it does by default', async ({ app, page }) => {
  await app.boot(setup);
  await rowMenu(page, fixing.title);
  await expect(menuItems(page).filter({ hasText: 'Acme copy a' })).toHaveCount(1);
  await expect(menuItems(page).filter({ hasText: 'Acme not today' })).toHaveCount(0);
});

test('an unavailable item shows dimmed with its reason where unavailableItems dims, and a press runs nothing', async ({ app, page }) => {
  await app.boot({ ...setup, settings: DIMMED });
  await rowMenu(page, fixing.title);
  const item = menuItems(page).filter({ hasText: 'Acme not today' });
  await expect(item).toHaveAttribute('aria-disabled', 'true');
  await expect(item).toHaveAttribute('data-tooltip', 'Not today');
  // Forced, since Playwright waits on an item that says it is disabled.
  await item.click({ force: true });
  expect(await pressed(page)).toEqual([]);
});

test('a press on an item runs it', async ({ app, page }) => {
  await app.boot(setup);
  await rowMenu(page, fixing.title);
  await menuItems(page).filter({ hasText: 'Acme copy a' }).click();
  expect(await pressed(page)).toEqual(['copy-a']);
});

test("a finished session's menu holds only the items that say finished, in their places", async ({ app, page }) => {
  await app.boot({ ...setup, finished: { [fixing.id]: Date.parse('2026-10-01T08:00:00.000Z') }, ...startingOn('done') });
  await rowMenu(page, fixing.title);
  await expect(menuItems(page)).toHaveText(['Acme copy x', 'Reopen', 'Unfinished', 'Delete session…', 'Select…']);
});

test('copyText puts the text on the clipboard and says so', async ({ app, page }) => {
  await allowClipboard(page);
  await app.boot(setup);
  await rowMenu(page, fixing.title);
  await menuItems(page).filter({ hasText: 'Acme copy x' }).click();
  await expect(page.locator('#toast-message')).toHaveText('Acme text copied.');
  expect(await clipboardText(page)).toBe('acme text');
});

test('a plugin switched off takes its items out of the next menu', async ({ app, page }) => {
  await app.boot(setup);
  await rowMenu(page, fixing.title);
  await expect(menuItems(page).filter({ hasText: /^Acme / })).not.toHaveCount(0);
  await app.emit('onPluginWindows', [EDITOR_WINDOW, TABS_WINDOW]);
  // Another session's menu, built afresh, where a second press on the same kebab would close the menu up.
  await rowMenu(page, other.title);
  await expect(page.locator('.kebab-menu').first()).toContainText(other.title);
  await expect(menuItems(page).filter({ hasText: 'Fork this session' })).toHaveCount(1);
  await expect(menuItems(page).filter({ hasText: /^Acme / })).toHaveCount(0);
});

test("sessionActions moves a plugin's action it names, hides one, and an action it does not name stays in the place it declares", async ({ app, page }) => {
  await app.boot({ ...setup, settings: settingsFileWith('settings.json', { sessionActions: { places: [{ id: 'mine', items: ['acme/actions/copy-x'] }, { id: 'open', items: ['fork'] }], hidden: ['acme/actions/copy-a'] } }) });
  await rowMenu(page, fixing.title);
  const labels = await menuItems(page).allTextContents();
  expect(labels.slice(0, 3)).toEqual(['Acme copy x', 'Fork this session', 'Open']);
  expect(labels).toContain('Acme on row');
  expect(labels.indexOf('Acme on row')).toBeGreaterThan(labels.indexOf('Open'));
  expect(labels).not.toContain('Acme copy a');
});

test('register refuses an action without an id, with an id not written as one, in a place there is not, and one the plugin registered already', async ({ app, page }) => {
  await app.boot(setup);
  await rowMenu(page, fixing.title);
  expect(await page.evaluate(() => (window as unknown as { acmeRefused?: string[] }).acmeRefused)).toEqual([
    'acme/actions registers a session action undefined, which is not lowercase letters, digits, hyphens and underscores.',
    'acme/actions registers a session action "Bad Id", which is not lowercase letters, digits, hyphens and underscores.',
    'acme/actions registers the session action nowhere in "elsewhere", which is none of open, linked, organise, copy, leave.',
    'acme/actions registers the session action copy-a twice.',
  ]);
});

test('an item unavailable without a reason is left out, and the plugin is named under the window', async ({ app, page }) => {
  await app.boot({ ...setup, settings: DIMMED });
  await page.evaluate(() => ((window as unknown as { acmeNoReason: boolean }).acmeNoReason = true));
  await rowMenu(page, fixing.title);
  await expect(menuItems(page).filter({ hasText: 'Fork this session' })).toHaveCount(1);
  await expect(menuItems(page).filter({ hasText: 'Acme no reason' })).toHaveCount(0);
  await expect(page.locator('.panel-note').getByText(/acme\/actions threw (again )?in its session action no-reason/)).toBeVisible();
});

test('an item whose before is no list of names is left out, and the plugin is named under the window', async ({ app, page }) => {
  await app.boot(setup);
  await page.evaluate(() => ((window as unknown as { acmeBadBefore: boolean }).acmeBadBefore = true));
  await rowMenu(page, fixing.title);
  await expect(menuItems(page).filter({ hasText: 'Fork this session' })).toHaveCount(1);
  await expect(menuItems(page).filter({ hasText: 'Acme bad before' })).toHaveCount(0);
  await expect(page.locator('.panel-note').getByText(/acme\/actions threw (again )?in its session action no-reason: its before is not a list of item names/)).toBeVisible();
});

test('a rule between items whose before is no list of names is refused too, the menu still drawn', async ({ app, page }) => {
  await app.boot(setup);
  await page.evaluate(() => ((window as unknown as { acmeBadBefore: string }).acmeBadBefore = 'separator'));
  await rowMenu(page, fixing.title);
  await expect(menuItems(page).filter({ hasText: 'Fork this session' })).toHaveCount(1);
  await expect(page.locator('.panel-note').getByText(/acme\/actions threw (again )?in its session action no-reason: its before is not a list of item names/)).toBeVisible();
});

test("an item that throws is left out of the menu, and the plugin is named under the window, its other items kept", async ({ app, page }) => {
  await app.boot(setup);
  await page.evaluate(() => ((window as unknown as { acmeThrow: boolean }).acmeThrow = true));
  await rowMenu(page, fixing.title);
  await expect(menuItems(page).filter({ hasText: 'Acme leave' })).toHaveCount(0);
  await expect(menuItems(page).filter({ hasText: 'Acme copy a' })).toHaveCount(1);
  await expect(page.locator('.panel-note').getByText(/acme\/actions threw (again )?in its session action leave/)).toBeVisible();
});
