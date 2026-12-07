import type { Locator, Page } from '@playwright/test';
import type { SettingsFileRead } from '../../../src/shared/config/settings';
import { session, settingsFileWith } from '../support/fixture';
import { expect, test } from '../support/harness';
import { openSettings } from '../support/settings';
import { menuItem, pickView, row, viewMenu } from '../support/window';

// Views in Settings → Sessions: the views in force, each by its name and id, and what `views` in settings.json changed, with a Reset per id changed, and why a `views` that cannot be used is not.
const file = (json: unknown): SettingsFileRead => settingsFileWith('settings.json', json);
const onDisk = (page: Page): Promise<unknown> => page.evaluate(() => window.__claudeUiFixture.settings.json);
const viewRow = (dialog: Locator, id: string): Locator => dialog.locator(`#settings-views-list [data-id-of="views"][data-id="${id}"]`);

test("lists the views in force, the app's in its order, each with its id and what was changed", async ({ app, page }) => {
  await app.boot({ settings: file({ views: { finished: { name: 'Done' }, recent: { name: 'Lately' } } }) });
  const dialog = await openSettings(page, 'Sessions');
  await expect(dialog.locator('#settings-views-list .settings-row-name')).toHaveText(['Unfinished', 'Everything', 'Lately', 'Done', 'Review', 'Now']);
  await expect(viewRow(dialog, 'finished').locator('.settings-tag')).toHaveText(['changed: name']);
  await expect(viewRow(dialog, 'recent').locator('.settings-tag')).toHaveText(['changed: name']);
  await expect(viewRow(dialog, 'review').locator('.settings-tag')).toHaveCount(0);
});

test('Reset on one view empties its entry and keeps the others', async ({ app, page }) => {
  await app.boot({ settings: file({ views: { finished: { name: 'Done' }, recent: { name: 'Lately' } } }) });
  const dialog = await openSettings(page, 'Sessions');
  await expect(viewRow(dialog, 'review').locator('.settings-default')).toBeHidden();
  await viewRow(dialog, 'finished').getByRole('button', { name: 'Reset' }).click();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  expect(await onDisk(page)).toEqual({ views: { finished: {}, recent: { name: 'Lately' } } });
});

test('a Reset saved in Settings reaches the view menu at once, as main does not tell the window of its own write', async ({ app, page }) => {
  const old = session({ id: '00000000-0000-4000-8000-0000000000f1', title: 'Old idea', lastActivity: new Date(Date.now() - 60 * 86_400_000).toISOString() });
  await app.boot({ sessions: [old], history: { [old.id]: [] }, settings: file({ views: { review: { name: 'Check' } } }) });
  await viewMenu(page).click();
  await expect(menuItem(page, 'Review')).toHaveCount(0);
  await expect(menuItem(page, 'Check')).toHaveCount(1);
  await page.keyboard.press('Escape');
  const dialog = await openSettings(page, 'Sessions');
  await viewRow(dialog, 'review').getByRole('button', { name: 'Reset' }).click();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await pickView(page, 'Review');
  await expect(row(page, old.title)).toBeVisible();
});

test('lists a view of yours after the shipped ones, marked yours, and says what is wrong with a file of yours', async ({ app, page }) => {
  const pinned = { id: 'pinned', name: 'Pinned', query: 'is:pinned', groupBy: 'none', sort: 'activity' };
  await app.boot({ yourViews: [{ name: 'pinned.jsonc', json: pinned }, { name: 'wrong.jsonc', json: { ...pinned, id: 'wrong', sort: 'size' } }] });
  const dialog = await openSettings(page, 'Sessions');
  await expect(dialog.locator('#settings-views-list .settings-row-name')).toHaveText(['Unfinished', 'Everything', 'Recent', 'Finished', 'Review', 'Now', 'Pinned']);
  await expect(viewRow(dialog, 'pinned').locator('.settings-tag')).toHaveText(['yours']);
  await expect(dialog.locator('#settings-views-problems')).toContainText('wrong.jsonc: "sort" is "size"');
});

test('the session list draws Unfinished and Recent as views changes them', async ({ app, page }) => {
  const pinned = session({ id: '00000000-0000-4000-8000-0000000000f2', title: 'Pinned one' });
  const other = session({ id: '00000000-0000-4000-8000-0000000000f3', title: 'Not pinned' });
  await app.boot({ sessions: [pinned, other], history: { [pinned.id]: [], [other.id]: [] }, pinned: [pinned.id], settings: file({ views: { unfinished: { query: '-is:finished is:pinned' } } }) });
  await expect(page.locator('#sessions .session .card-title')).toHaveText([pinned.title]);
  // Recent, left as shipped, holds both.
  await pickView(page, 'Recent');
  await expect(page.locator('#sessions .session .card-title')).toHaveCount(2);
});

test('a views entry with a mistake is left out and Settings says why, while the other entries are used', async ({ app, page }) => {
  await app.boot({ settings: file({ views: { finished: { name: 'Done' }, recent: { query: 'is:pin' } } }) });
  const dialog = await openSettings(page, 'Sessions');
  await expect(dialog.locator('#settings-views-problems')).toContainText('Not used, in views in settings.json: "recent": "query" does not read');
  await expect(viewRow(dialog, 'finished').locator('.settings-tag')).not.toHaveCount(0);
  await expect(viewRow(dialog, 'recent').locator('.settings-tag')).toHaveCount(0);
});
