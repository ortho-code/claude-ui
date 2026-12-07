import type { Locator, Page } from '@playwright/test';
import { settingsFileWith } from '../support/fixture';
import { expect, test } from '../support/harness';
import { openSettings } from '../support/settings';

// Which plugins are switched off is `plugins` in settings.json, set there by hand; Settings' Plugins section says so, says what is wrong with it, lists each plugin left out with why, and draws a switch for each on-off option of a plugin in force.

const onDisk = (page: Page): Promise<unknown> => page.evaluate(() => window.__claudeUiFixture.settings.json);

test('a mistake in plugins shows under its group and marks the Plugins section', async ({ app, page }) => {
  await app.boot({ settings: settingsFileWith('settings.json', { plugins: { 'claude-ui/artifacts': { enabled: 'no' } } }) });
  const dialog = await openSettings(page, 'Plugins');
  await expect(dialog.getByRole('tab', { name: 'Plugins' })).toHaveClass(/\bhas-mistake\b/);
  await expect(dialog.locator('#settings-plugins-problems')).toHaveText('What plugins in settings.json changes is not used, so every plugin is in force: claude-ui/artifacts.enabled is not true or false.');
});

test('each plugin left out shows with why under the group, after a mistake in plugins, and marks the Plugins section', async ({ app, page }) => {
  const leftOut = [
    { name: 'acme/tracker', why: 'it requires acme/tickets, which no plugin is named' },
    { name: 'plugins/todo/', why: 'a plugin sits in a folder of its vendor, plugins/<vendor>/<name>/; move it into one, such as plugins/acme/todo/' },
  ];
  await app.boot({ pluginsLeftOut: leftOut, settings: settingsFileWith('settings.json', { plugins: { 'claude-ui/artifacts': { enabled: 'no' } } }) });
  const dialog = await openSettings(page, 'Plugins');
  await expect(dialog.getByRole('tab', { name: 'Plugins' })).toHaveClass(/\bhas-mistake\b/);
  await expect(dialog.locator('#settings-plugins-problems > *')).toHaveText([
    'What plugins in settings.json changes is not used, so every plugin is in force: claude-ui/artifacts.enabled is not true or false.',
    'acme/tracker is not in force: it requires acme/tickets, which no plugin is named',
    'plugins/todo/ is not in force: a plugin sits in a folder of its vendor, plugins/<vendor>/<name>/; move it into one, such as plugins/acme/todo/',
  ]);
});

test('a plugin left out marks the Plugins section with nothing wrong in plugins itself', async ({ app, page }) => {
  await app.boot({ pluginsLeftOut: [{ name: 'acme/tracker', why: 'it requires acme/tickets, which is switched off' }] });
  const dialog = await openSettings(page, 'Plugins');
  await expect(dialog.getByRole('tab', { name: 'Plugins' })).toHaveClass(/\bhas-mistake\b/);
  await expect(dialog.locator('#settings-plugins-problems')).toHaveText('acme/tracker is not in force: it requires acme/tickets, which is switched off');
});

const tracker = { name: 'acme/tracker', title: 'Tracker', options: [{ name: 'ask', kind: 'on-off' as const, default: true, words: 'Ask the tracker about each ticket' }, { name: 'days', kind: 'number' as const }] };
const switchOf = (page: Page): Locator => page.getByRole('switch', { name: 'Ask the tracker about each ticket' });

test('a plugin in force shows by its title with a switch for each on-off option, at its default until the settings give it', async ({ app, page }) => {
  await app.boot({ pluginsInForce: [tracker] });
  const dialog = await openSettings(page, 'Plugins');
  await expect(dialog.locator('.settings-plugin .dialog-label')).toHaveText(['Tracker']);
  await expect(dialog.locator('.settings-plugin [role="switch"]')).toHaveCount(1);
  await expect(switchOf(page)).toBeChecked();
});

test("a switch turned off saves the option, and turned back to its default takes it out again, the plugin's other settings kept", async ({ app, page }) => {
  await app.boot({ pluginsInForce: [tracker], settings: settingsFileWith('settings.json', { plugins: { 'acme/tracker': { options: { days: 7 } } } }) });
  let dialog = await openSettings(page, 'Plugins');
  await switchOf(page).uncheck();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect.poll(() => onDisk(page)).toEqual({ plugins: { 'acme/tracker': { options: { days: 7, ask: false } } } });

  dialog = await openSettings(page, 'Plugins');
  await expect(switchOf(page)).not.toBeChecked();
  await switchOf(page).check();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect.poll(() => onDisk(page)).toEqual({ plugins: { 'acme/tracker': { options: { days: 7 } } } });
});

test('a switch cannot be changed while plugins has a mistake in its shape, since a save would write every entry of it', async ({ app, page }) => {
  await app.boot({ pluginsInForce: [tracker], settings: settingsFileWith('settings.json', { plugins: { 'claude-ui/artifacts': { enabled: false }, 'acme/tracker': { enabled: 'no' } } }) });
  await openSettings(page, 'Plugins');
  await expect(switchOf(page)).toBeDisabled();
});

test('a Reset of plugins puts the switches back at their defaults, and a switch changed after it changes what the Reset would write', async ({ app, page }) => {
  await app.boot({ pluginsInForce: [tracker], settings: settingsFileWith('settings.json', { plugins: { 'acme/tracker': { options: { ask: false } } } }) });
  const dialog = await openSettings(page, 'Plugins');
  const save = dialog.getByRole('button', { name: 'Save' });
  await expect(switchOf(page)).not.toBeChecked();
  await dialog.locator('#settings-plugins-default').getByRole('button', { name: 'Reset' }).click();
  await expect(switchOf(page)).toBeChecked();
  // Off again over the Reset is the file as it stands, so nothing is left to save.
  await switchOf(page).uncheck();
  await expect(save).toBeDisabled();
  await switchOf(page).check();
  await save.click();
  await expect.poll(() => onDisk(page)).toEqual({ plugins: {} });
});

test('plugins switched off in settings.json show no mistake', async ({ app, page }) => {
  await app.boot({ settings: settingsFileWith('settings.json', { plugins: { 'claude-ui/artifacts': { enabled: false } } }) });
  const dialog = await openSettings(page, 'Plugins');
  await expect(dialog.getByRole('tab', { name: 'Plugins' })).not.toHaveClass(/\bhas-mistake\b/);
  await expect(dialog.locator('#settings-plugins-problems')).toHaveText('');
});
