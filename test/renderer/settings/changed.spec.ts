import type { Locator, Page } from '@playwright/test';
import type { SettingsFileRead } from '../../../src/shared/config/settings';
import { settingsFileWith } from '../support/fixture';
import { expect, test } from '../support/harness';
import { openSettings } from '../support/settings';
import { TICKETS } from '../../tickets';

/** The tickets fixture's needs-you types these checks change, by their full names. */
const DONE = `${TICKETS}/ticket.done`;
const DROPPED = `${TICKETS}/ticket.dropped`;

/** The tickets plugin in force, so its kind's types are the window's. */

// What differs from the defaults (decided 2026-11-08): under each setting that differs, its default and a Reset that puts it back when you save; and a switch that narrows every section to those settings.
const file = (json: unknown): SettingsFileRead => settingsFileWith('settings.json', json);
const onDisk = (page: Page): Promise<unknown> => page.evaluate(() => window.__claudeUiFixture.settings.json);
const defaultOf = (dialog: Locator, key: string): Locator => dialog.locator(`#settings-${key}-default`);
const needsYouRow = (dialog: Locator, id: string): Locator => dialog.locator(`#settings-needs-you-list [data-id-of="needsYou"][data-id="${id}"]`);

test('a setting that differs from the default says the default under it, and one at its default says nothing', async ({ app, page }) => {
  await app.boot({ settings: file({ undoRunning: 'cold', needsYou: { [DONE]:{ enabled: false } } }) });
  const dialog = await openSettings(page, 'Sessions');
  await expect(defaultOf(dialog, 'undoRunning')).toBeVisible();
  await expect(defaultOf(dialog, 'undoRunning').locator('.settings-default-value')).toHaveText('"start"');
  await dialog.getByRole('tab', { name: 'General' }).click();
  await expect(defaultOf(dialog, 'runningSessionsAtLaunch')).toBeHidden();
  await dialog.getByRole('tab', { name: 'Needs you' }).click();
  await expect(needsYouRow(dialog, DONE).locator('.settings-default-value')).toHaveText('as the app ships it');
  await expect(needsYouRow(dialog, DROPPED).locator('.settings-default')).toBeHidden();

  await app.settingsOnDisk(file({}));
  await expect(needsYouRow(dialog, DONE).locator('.settings-default')).toBeHidden();
});

test('a value the file gives that is not used says the default in force under the reason', async ({ app, page }) => {
  await app.boot({ settings: file({ plugins: { 'acme/tracker': false } }) });
  const dialog = await openSettings(page, 'Plugins');
  await expect(dialog.locator('#settings-plugins-problems')).toContainText('acme/tracker is not an object.');
  await expect(defaultOf(dialog, 'plugins').locator('.settings-default-value')).toHaveText('{}');
});

test('Reset on a setting with a field puts the default in the field, and Save writes it', async ({ app, page }) => {
  await app.boot({ settings: file({ undoRunning: 'cold', locale: 'nl-NL' }) });
  const dialog = await openSettings(page, 'Sessions');
  const save = dialog.getByRole('button', { name: 'Save' });
  await expect(save).toBeDisabled();
  await defaultOf(dialog, 'undoRunning').getByRole('button', { name: 'Reset' }).click();
  await expect(dialog.getByLabel('When Undo brings back a tab whose claude was running')).toHaveValue('start');
  await expect(defaultOf(dialog, 'undoRunning').getByRole('button')).toHaveText('Reset pending');
  await expect(defaultOf(dialog, 'undoRunning').getByRole('button')).toBeDisabled();
  await save.click();
  await expect(dialog).toBeHidden();
  expect(await onDisk(page)).toEqual({ undoRunning: 'start', locale: 'nl-NL' });
});

test('Reset on a name in plugins no plugin has, under the list, empties that entry with Save, the others left as they were', async ({ app, page }) => {
  await app.boot({ settings: file({ plugins: { 'acme/tracker': { enabled: false } }, locale: 'nl-NL' }) });
  const dialog = await openSettings(page, 'Plugins');
  await defaultOf(dialog, 'plugins').getByRole('button', { name: 'Reset' }).click();
  await expect(dialog.getByRole('tab', { name: 'Plugins' })).toHaveClass(/\bhas-change\b/);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  expect(await onDisk(page)).toEqual({ plugins: { 'acme/tracker': {} }, locale: 'nl-NL' });
});

const about = { version: '1.4.0', description: null, author: null, adds: [], requires: [] };
const ask = { name: 'ask', kind: 'on-off' as const, default: true, words: 'Ask first' };
const pluginRow = (dialog: Locator, name: string): Locator => dialog.locator(`.settings-plugin[data-plugin="${name}"]`);

test('Reset in a plugin’s block puts back its switch and its options, and keeps what the others have, a change to one not saved yet among them', async ({ app, page }) => {
  await app.boot({
    settings: file({ plugins: { 'acme/board': { options: { ask: false } }, 'acme/tickets': { enabled: false } } }),
    pluginsInForce: [{ name: 'acme/board', title: 'Board', code: false, options: [ask], about }, { name: 'acme/chart', title: 'Chart', code: false, options: [ask], about }],
    pluginsNotInForce: [{ name: 'acme/tickets', title: 'Tickets', about, off: true, why: null }],
  });
  const dialog = await openSettings(page, 'Plugins');
  const resetOf = (name: string): Locator => pluginRow(dialog, name).locator('.settings-reset');
  await expect(defaultOf(dialog, 'plugins')).toBeHidden();
  await expect(resetOf('acme/chart')).toHaveCount(0);
  await expect(pluginRow(dialog, 'acme/board').locator('.settings-default-value')).toHaveText('as the plugin ships it');
  await pluginRow(dialog, 'acme/chart').getByLabel('Ask first').uncheck();

  await resetOf('acme/tickets').click();
  await expect(resetOf('acme/tickets')).toHaveText('Reset pending');
  await expect(dialog.getByRole('switch', { name: 'Tickets', exact: true })).toBeChecked();
  await expect(pluginRow(dialog, 'acme/board').getByLabel('Ask first')).not.toBeChecked();
  await expect(pluginRow(dialog, 'acme/chart').getByLabel('Ask first')).not.toBeChecked();
  await expect(resetOf('acme/board')).toHaveText('Reset');

  await resetOf('acme/board').click();
  await expect(pluginRow(dialog, 'acme/board').getByLabel('Ask first')).toBeChecked();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  expect(await onDisk(page)).toEqual({ plugins: { 'acme/board': {}, 'acme/tickets': {}, 'acme/chart': { options: { ask: false } } } });
});

test('a Reset waiting for Save keeps what settings.json gained of the other plugins meanwhile', async ({ app, page }) => {
  await app.boot({
    settings: file({ plugins: { 'acme/board': { options: { ask: false } } } }),
    pluginsInForce: ['Board', 'Chart'].map((title) => ({ name: `acme/${title.toLowerCase()}`, title, code: false, options: [ask], about })),
  });
  const dialog = await openSettings(page, 'Plugins');
  await pluginRow(dialog, 'acme/board').locator('.settings-reset').click();
  await app.settingsOnDisk(file({ plugins: { 'acme/board': { options: { ask: false } }, 'acme/chart': { options: { ask: false } } } }));
  await expect(pluginRow(dialog, 'acme/chart').getByLabel('Ask first')).not.toBeChecked();
  await expect(pluginRow(dialog, 'acme/board').locator('.settings-reset')).toHaveText('Reset pending');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  expect(await onDisk(page)).toEqual({ plugins: { 'acme/board': {}, 'acme/chart': { options: { ask: false } } } });
});

test('Only what differs shows the plugins that differ and those not working, and counts the ones that differ', async ({ app, page }) => {
  const why = 'its plugin.json does not parse';
  await app.boot({
    settings: file({ plugins: { 'acme/board': { options: { ask: false } }, 'acme/tickets': { enabled: false } } }),
    pluginsInForce: ['Board', 'Chart'].map((title) => ({ name: `acme/${title.toLowerCase()}`, title, code: false, options: [ask], about })),
    pluginsNotInForce: [{ name: 'acme/tickets', title: 'Tickets', about, off: true, why: null }, { name: 'acme/zither', title: 'acme/zither', about: null, off: false, why }],
    pluginsLeftOut: [{ name: 'acme/zither', why }],
  });
  const dialog = await openSettings(page, 'Plugins');
  await dialog.getByRole('switch', { name: 'Only what differs' }).check();
  for (const name of ['acme/board', 'acme/tickets', 'acme/zither']) await expect(pluginRow(dialog, name)).toBeVisible();
  await expect(pluginRow(dialog, 'acme/chart')).toBeHidden();
  await expect(dialog.getByRole('tab', { name: 'Plugins' }).locator('.settings-count')).toHaveText('2');
  await dialog.getByRole('switch', { name: 'Only what differs' }).uncheck();
  await expect(pluginRow(dialog, 'acme/chart')).toBeVisible();
});

test('Reset on one id of needsYou, on its row, empties that entry and keeps the others, and an emptied one is no change', async ({ app, page }) => {
  await app.boot({ settings: file({ needsYou: { [DONE]:{ enabled: false }, [DROPPED]:{ enabled: false } } }) });
  let dialog = await openSettings(page, 'Needs you');
  await needsYouRow(dialog, DONE).getByRole('button', { name: 'Reset' }).click();
  await expect(needsYouRow(dialog, DONE).getByRole('button')).toHaveText('Reset pending');
  await expect(needsYouRow(dialog, DROPPED).getByRole('button')).toHaveText('Reset');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  expect(await onDisk(page)).toEqual({ needsYou: { [DONE]:{}, [DROPPED]:{ enabled: false } } });

  dialog = await openSettings(page, 'Needs you');
  await expect(needsYouRow(dialog, DONE).locator('.settings-default')).toBeHidden();
  await expect(needsYouRow(dialog, DONE).locator('.settings-tag')).toHaveCount(0);
});

test('Only what differs shows the strength order’s mistake under it, though the looks are as they ship', async ({ app, page }) => {
  await app.boot({ settings: file({ strength: ['waiting', 'busy', 'background', 'ready', 'closed'] }) });
  const dialog = await openSettings(page, 'Appearance');
  await dialog.getByRole('switch', { name: 'Only what differs' }).check();
  await expect(dialog.locator('#settings-strength-problems')).toBeVisible();
  await expect(dialog.locator('#settings-strength-problems')).toContainText('The order in settings.json is not used');
});

test('Only what differs shows a needsYou entry left out, though it changes nothing that is used', async ({ app, page }) => {
  await app.boot({ settings: file({ needsYou: { 'app.nope': { enabled: false } } }) });
  const dialog = await openSettings(page, 'Needs you');
  await dialog.getByRole('switch', { name: 'Only what differs' }).check();
  await expect(dialog.locator('#settings-needs-you-problems')).toBeVisible();
  await expect(dialog.locator('#settings-needs-you-problems')).toContainText('"app.nope": nothing the app ships has the id "app.nope"');
});

test('Only what differs shows a plugin left out, though plugins is as it ships', async ({ app, page }) => {
  await app.boot({ pluginsLeftOut: [{ name: 'acme/tracker', why: 'it requires acme/tickets, which no plugin is named' }] });
  const dialog = await openSettings(page, 'Plugins');
  await dialog.getByRole('switch', { name: 'Only what differs' }).check();
  await expect(dialog.locator('#settings-plugins-problems')).toBeVisible();
  await expect(dialog.locator('#settings-plugins-problems')).toHaveText('acme/tracker is not working: it requires acme/tickets, which no plugin is named');
});

test('Cancel after a Reset writes nothing, and the next open offers the Reset again', async ({ app, page }) => {
  await app.boot({ settings: file({ plugins: { 'acme/tracker': { enabled: false } } }) });
  let dialog = await openSettings(page, 'Plugins');
  await defaultOf(dialog, 'plugins').getByRole('button', { name: 'Reset' }).click();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  expect(await app.calls('setSettings')).toEqual([]);
  dialog = await openSettings(page, 'Plugins');
  await expect(defaultOf(dialog, 'plugins').getByRole('button')).toHaveText('Reset');
  await expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled();
});

test('Only what differs narrows each section to its settings that differ, counts them in the list, and dims a section with none', async ({ app, page }) => {
  await app.boot({ settings: file({ locale: 'nl-NL', undoRunning: 'cold', needsYou: { [DONE]:{ enabled: false } } }) });
  const dialog = await openSettings(page, 'General');
  const general = dialog.getByRole('tabpanel', { name: 'General' });
  await dialog.getByRole('switch', { name: 'Only what differs' }).check();

  await expect(dialog.getByLabel('Language for times and dates')).toBeVisible();
  await expect(dialog.getByLabel('Default launch flags')).toBeHidden();
  await expect(general.locator('#settings-folder-config')).toBeHidden();
  await expect(general.locator('.settings-hint')).toHaveText('Showing the setting here that differs from the defaults; switch off Only what differs to see them all.');
  await expect(dialog.getByRole('tab', { name: 'Sessions' }).locator('.settings-count')).toHaveText('1');
  await expect(dialog.getByRole('tab', { name: 'Plugins' })).toHaveClass(/\bdimmed\b/);

  await dialog.getByRole('tab', { name: 'Needs you' }).click();
  await expect(needsYouRow(dialog, DONE)).toBeVisible();
  await expect(needsYouRow(dialog, 'finish-up')).toBeVisible();
  await expect(needsYouRow(dialog, DROPPED)).toBeHidden();
  await expect(needsYouRow(dialog, 'back-to-work')).toBeHidden();

  await dialog.getByRole('switch', { name: 'Only what differs' }).uncheck();
  await expect(needsYouRow(dialog, DROPPED)).toBeVisible();
  await expect(needsYouRow(dialog, 'back-to-work')).toBeVisible();
  await expect(dialog.getByRole('tab', { name: 'Plugins' })).not.toHaveClass(/\bdimmed\b/);
});
