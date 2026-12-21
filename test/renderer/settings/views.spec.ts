import type { Locator, Page } from '@playwright/test';
import type { SettingsFileRead } from '../../../src/shared/config/settings';
import { listsViews, session, settingsFileWith } from '../support/fixture';
import { expect, test } from '../support/harness';
import { openSettings } from '../support/settings';
import { menuItem, pickView, row, viewMenu } from '../support/window';

// Views in Settings → Sessions: the views in force, each by its name and id, and what `views` in settings.json changed, with a Reset per id changed, and why a `views` that cannot be used is not.
const file = (json: unknown): SettingsFileRead => settingsFileWith('settings.json', json);
const onDisk = (page: Page): Promise<unknown> => page.evaluate(() => window.__claudeUiFixture.settings.json);
const viewRow = (dialog: Locator, id: string): Locator => dialog.locator(`#settings-views-list [data-id-of="views"][data-id="${id}"]`);

test("lists the views in force, the app's then a plugin's in its order, each with its id and what was changed", async ({ app, page }) => {
  await app.boot({ pluginViews: listsViews(), settings: file({ views: { everything: { name: 'All of them' }, 'acme/lists/flat': { name: 'Lately' } } }) });
  const dialog = await openSettings(page, 'Sessions');
  await expect(dialog.locator('#settings-views-list .settings-row-name')).toHaveText(['All of them', 'Open', 'Done', 'Lately', 'Split']);
  await expect(viewRow(dialog, 'everything').locator('.settings-tag')).toHaveText(['changed: name']);
  await expect(viewRow(dialog, 'acme/lists/flat').locator('.settings-tag')).toHaveText(['the plugin acme/lists', 'changed: name']);
  await expect(viewRow(dialog, 'acme/lists/done').locator('.settings-tag')).toHaveText(['the plugin acme/lists']);
});

test('Reset on one view empties its entry and keeps the others', async ({ app, page }) => {
  await app.boot({ pluginViews: listsViews(), settings: file({ views: { everything: { name: 'All of them' }, 'acme/lists/flat': { name: 'Lately' } } }) });
  const dialog = await openSettings(page, 'Sessions');
  await expect(viewRow(dialog, 'acme/lists/done').locator('.settings-default')).toBeHidden();
  await viewRow(dialog, 'everything').getByRole('button', { name: 'Reset' }).click();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  expect(await onDisk(page)).toEqual({ views: { everything: {}, 'acme/lists/flat': { name: 'Lately' } } });
});

test('a Reset saved in Settings reaches the view menu at once, as main does not tell the window of its own write', async ({ app, page }) => {
  const old = session({ id: '00000000-0000-4000-8000-0000000000f1', title: 'Old idea', lastActivity: new Date(Date.now() - 60 * 86_400_000).toISOString() });
  await app.boot({ sessions: [old], history: { [old.id]: [] }, pluginViews: listsViews(), settings: file({ views: { 'acme/lists/flat': { name: 'Check' } } }) });
  await viewMenu(page).click();
  await expect(menuItem(page, 'Flat')).toHaveCount(0);
  await expect(menuItem(page, 'Check')).toHaveCount(1);
  await page.keyboard.press('Escape');
  const dialog = await openSettings(page, 'Sessions');
  await viewRow(dialog, 'acme/lists/flat').getByRole('button', { name: 'Reset' }).click();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await pickView(page, 'Flat');
  await expect(row(page, old.title)).toBeVisible();
});

test('lists a view of yours after the shipped ones, marked yours, and says what is wrong with a file of yours', async ({ app, page }) => {
  const worktrees = { id: 'worktrees', name: 'Worktrees', query: 'is:worktree', groupBy: 'none', sort: 'activity' };
  await app.boot({ yourViews: [{ name: 'worktrees.jsonc', json: worktrees }, { name: 'wrong.jsonc', json: { ...worktrees, id: 'wrong', sort: 'size' } }] });
  const dialog = await openSettings(page, 'Sessions');
  await expect(dialog.locator('#settings-views-list .settings-row-name')).toHaveText(['Everything', 'Worktrees']);
  await expect(viewRow(dialog, 'worktrees').locator('.settings-tag')).toHaveText(['yours']);
  await expect(dialog.locator('#settings-views-problems')).toContainText('wrong.jsonc: "sort" is "size"');
});

test('the session list draws the views as views changes them', async ({ app, page }) => {
  const worktrees = session({ id: '00000000-0000-4000-8000-0000000000f2', title: 'In a worktree', worktree: 'feature-x' });
  const other = session({ id: '00000000-0000-4000-8000-0000000000f3', title: 'Not in one' });
  await app.boot({ sessions: [worktrees, other], history: { [worktrees.id]: [], [other.id]: [] }, pluginViews: listsViews(), settings: file({ views: { everything: { query: 'is:worktree' } } }) });
  await expect(page.locator('#sessions .session .card-title')).toHaveText([worktrees.title]);
  // Flat, left as its plugin ships it, holds both.
  await pickView(page, 'Flat');
  await expect(page.locator('#sessions .session .card-title')).toHaveCount(2);
});

test('a views entry with a mistake is left out and Settings says why, while the other entries are used', async ({ app, page }) => {
  await app.boot({ pluginViews: listsViews(), settings: file({ views: { everything: { name: 'All of them' }, 'acme/lists/flat': { query: 'is:pin' } } }) });
  const dialog = await openSettings(page, 'Sessions');
  await expect(dialog.locator('#settings-views-problems')).toContainText('Not used, in views in settings.json: "acme/lists/flat": "query" does not read');
  await expect(viewRow(dialog, 'everything').locator('.settings-tag')).toHaveText(['changed: name']);
  await expect(viewRow(dialog, 'acme/lists/flat').locator('.settings-tag')).toHaveText(['the plugin acme/lists']);
});
