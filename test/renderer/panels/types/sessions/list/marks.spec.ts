import type { Page } from '@playwright/test';
import { session, startingOn } from '../../../../support/fixture';
import { expect, test } from '../../../../support/harness';
import { row, tabLabel, titles, pickView } from '../../../../support/window';

// A session's marks are main's to keep (docs/architecture/sessions.md § App-side metadata and session groups): a pin floats its row in its own section in Everything, which floats the pinned, and finishing puts the session away, closing its tab, until the finished view gives it back.
const newer = session({ id: '00000000-0000-4000-8000-0000000000b1', title: 'Newer session' });
const older = session({ id: '00000000-0000-4000-8000-0000000000b2', title: 'Older session' });
const fixture = { sessions: [newer, older], history: { [newer.id]: [], [older.id]: [] } };

const menuItem = async (page: Page, title: string, label: string): Promise<void> => {
  await row(page, title).locator('.session-kebab').click();
  await page.locator('.kebab-menu button', { hasText: label }).click();
};

test('a pin floats its row to the top of its section and says it can be undone, and unpinning puts it back', async ({ app, page }) => {
  await app.boot(fixture);
  await expect(titles(page)).toHaveText([newer.title, older.title]);

  const pin = row(page, older.title).locator('.pin');
  await expect(pin).toHaveAttribute('data-tooltip', 'Pin');
  await pin.click();
  await expect(titles(page)).toHaveText([older.title, newer.title]);
  await expect(pin).toHaveAttribute('data-tooltip', 'Unpin');
  await expect(pin).toBeEnabled();

  await pin.click();
  await expect(titles(page)).toHaveText([newer.title, older.title]);
  await expect(pin).toHaveAttribute('data-tooltip', 'Pin');
  expect(await app.calls('togglePin')).toEqual([[older.id], [older.id]]);
});

test('finishing closes the session\'s tab and moves its row to the finished view, and making it unfinished gives it back without the tab', async ({ app, page }) => {
  await app.boot({ ...fixture, ...startingOn('open'), openSessions: [older.id] });
  await expect(tabLabel(page, older.title)).toBeVisible();

  await menuItem(page, older.title, 'Finished');
  await expect(row(page, older.title)).toHaveCount(0);
  await expect(tabLabel(page, older.title)).toHaveCount(0);
  await expect(titles(page)).toHaveText([newer.title]);

  // The finished view puts it back rather than working it: a reopen and a delete on the row, and its menu, no pin.
  await pickView(page, 'Done');
  await expect(titles(page)).toHaveText([older.title]);
  await expect(row(page, older.title).locator('.card-meta')).toContainText('finished');
  await expect(row(page, older.title).locator('.reopen-btn')).toBeVisible();
  await expect(row(page, older.title).locator('.pin')).toBeHidden();
  await expect(row(page, older.title).locator('.session-kebab')).toBeVisible();

  await row(page, older.title).locator('.session-kebab').click();
  await page.locator('.kebab-menu button.menu-row', { hasText: /^Unfinished$/ }).click();
  await expect(titles(page)).toHaveText([]);
  await pickView(page, 'Open');
  await expect(titles(page)).toHaveText([newer.title, older.title]);
  await expect(tabLabel(page, older.title)).toHaveCount(0);
  expect(await app.calls('finish')).toEqual([[[older.id]]]);
  expect(await app.calls('unfinish')).toEqual([[[older.id]]]);
});
