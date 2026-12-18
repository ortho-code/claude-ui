import type { Locator } from '@playwright/test';
import { PALETTE } from '../../../src/shared/status/looks';
import { settingsFileWith } from '../support/fixture';
import { expect, test } from '../support/harness';
import { openSettings } from '../support/settings';
import { TICKETS, TO_REVIEW } from '../../tickets';

/** The tickets fixture's needs-you types these checks list or change, by their full names. */
const DONE = `${TICKETS}/ticket.done`;
const DROPPED = `${TICKETS}/ticket.dropped`;
const REVIEW = `${TICKETS}/ticket.review`;

// What Settings shows but cannot change yet (decided 2026-11-08): the needs-you categories and types in force under Needs you, and the strength order in force under Appearance, each drawn in its look.
const rgb = (hex: string): string => `rgb(${[1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(', ')})`;
/** The tickets plugin in force, so its kind's types are the window's. */

const fill = (dot: Locator): Promise<string> => dot.evaluate((element) => getComputedStyle(element).backgroundColor);

test('Needs you lists every category with a type in Now’s order, a plugin’s among the app’s, with its types, saying which are off, which links they fire for, and what needsYou changed', async ({ app, page }) => {
  await app.boot({ settings: settingsFileWith('settings.json', { needsYou: { [DONE]:{ enabled: false }, [REVIEW]:{ roles: ['watcher'] } } }) });
  const list = (await openSettings(page, 'Needs you')).locator('#settings-needs-you-list');
  await expect(list.locator('.settings-category-row .settings-row-id')).toHaveText(['your-turn', 'back-to-work', TO_REVIEW, 'look-again', 'reminders', 'finish-up']);

  const merged = list.locator('.settings-type-row', { hasText: DONE });
  await expect(merged.locator('.settings-tag')).toHaveText(['off', 'changed: enabled']);
  const approved = list.locator('.settings-type-row', { hasText: REVIEW });
  await expect(approved.locator('.settings-tag')).toHaveText(['for a ticket you watch', 'changed: roles']);
  const closed = list.locator('.settings-type-row', { hasText: DROPPED });
  await expect(closed.locator('.settings-tag')).toHaveCount(0);
  await expect(list.locator('.settings-type-row', { hasText: 'claude.asks' }).locator('.settings-tag')).toHaveText(["claude's status"]);
});

test('a type is drawn in its look, and one of Your turn’s as the status it is', async ({ app, page }) => {
  await app.boot({ settings: settingsFileWith('settings.json', { looks: { [DONE]:{ colour: 'teal' } } }) });
  const list = (await openSettings(page, 'Needs you')).locator('#settings-needs-you-list');
  expect(await fill(list.locator('.settings-type-row', { hasText: DONE }).locator('.nudge'))).toBe(rgb(PALETTE.teal));
  expect(await fill(list.locator('.settings-type-row', { hasText: DROPPED }).locator('.nudge'))).toBe(rgb(PALETTE.mauve));
  await expect(list.locator('.settings-type-row', { hasText: 'claude.asks' }).locator('.nudge')).toHaveClass(/\bwaiting\b/);
});

test('Appearance lists the strength order in force, needs-you opened into the categories it stands for', async ({ app, page }) => {
  await app.boot({ settings: settingsFileWith('settings.json', { strength: ['waiting', 'back-to-work', 'busy', 'background', 'needs-you', 'ready', 'closed'] }) });
  const order = (await openSettings(page, 'Appearance')).locator('#settings-strength-list .settings-row-name');
  await expect(order).toHaveText(['Waiting for you', 'Back to work', 'Working', 'Working in the background', 'To review', 'Look again', 'Reminders', 'Finish up', 'Needs you, any other reason', 'At its prompt', 'Not running']);
});

/** `needsYou` moving both of Finish up's types to Back to work, so no type in force files under Finish up. */
const emptied = { [DONE]:{ category: 'back-to-work' }, [DROPPED]:{ category: 'back-to-work' } };

test('a category no type in force files under is left out of both lists, its look and place kept for when one does', async ({ app, page }) => {
  await app.boot({ settings: settingsFileWith('settings.json', { needsYou: emptied }) });
  const dialog = await openSettings(page, 'Needs you');
  await expect(dialog.locator('#settings-needs-you-list .settings-category-row .settings-row-id')).toHaveText(['your-turn', 'back-to-work', TO_REVIEW, 'look-again', 'reminders']);
  await dialog.getByRole('tab', { name: 'Appearance', exact: true }).click();
  await expect(dialog.locator('#settings-strength-list .settings-row-name')).toHaveText(['Waiting for you', 'Working', 'Working in the background', 'Back to work', 'To review', 'Look again', 'Reminders', 'Needs you, any other reason', 'At its prompt', 'Not running']);
});

test('a category no type in force files under shows while needsYou changes it, so the change has its row', async ({ app, page }) => {
  await app.boot({ settings: settingsFileWith('settings.json', { needsYou: { ...emptied, 'finish-up': { label: 'Wrapping up' } } }) });
  const dialog = await openSettings(page, 'Needs you');
  await expect(dialog.locator('#settings-needs-you-list .settings-category-row', { hasText: 'finish-up' }).locator('.settings-tag')).toHaveText(['changed: label']);
  await dialog.getByRole('tab', { name: 'Appearance', exact: true }).click();
  await expect(dialog.locator('#settings-strength-list .settings-row-name', { hasText: 'Wrapping up' })).toHaveCount(1);
});

test('an entry of the order no category in force has is left out of the list', async ({ app, page }) => {
  await app.boot({ settings: settingsFileWith('settings.json', { strength: ['waiting', 'ticket-triage', 'busy', 'background', 'needs-you', 'ready', 'closed'] }) });
  const order = (await openSettings(page, 'Appearance')).locator('#settings-strength-list .settings-row-id');
  await expect(order.filter({ hasText: 'ticket-triage' })).toHaveCount(0);
});

test('the lists follow settings.json while Settings is open', async ({ app, page }) => {
  await app.boot({});
  const dialog = await openSettings(page, 'Needs you');
  const merged = dialog.locator('#settings-needs-you-list .settings-type-row', { hasText: DONE });
  await expect(merged.locator('.settings-tag')).toHaveCount(0);
  await app.settingsOnDisk(settingsFileWith('settings.json', { needsYou: { [DONE]:{ enabled: false } } }));
  await expect(merged.locator('.settings-tag').first()).toHaveText('off');
});
