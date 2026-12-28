import type { Locator, Page } from '@playwright/test';
import { settingsFileWith } from '../support/fixture';
import { expect, test } from '../support/harness';
import { PARENTS } from '../../../src/shared/plugins/parents';
import { TABS } from '../../../src/shared/plugins/tabs';
import { openSettings } from '../support/settings';

// Which plugins are switched off is `plugins` in settings.json, set there by hand; Settings' Plugins section says so, says what is wrong with it, lists each plugin left out with why, and draws a control for each option of a plugin in force that it can draw.

test('what settings.json holds of the plugins shows on a press of the button beside the first line, and goes on another', async ({ app, page }) => {
  await app.boot();
  const dialog = await openSettings(page, 'Plugins');
  const [more, about] = [dialog.getByRole('button', { name: 'About plugins in settings.json' }), dialog.locator('#settings-plugins-about')];
  await expect(about).toBeHidden();
  await more.click();
  await expect(about).toContainText('One is switched off by its name');
  await expect(more).toHaveAttribute('aria-expanded', 'true');
  await more.click();
  await expect(about).toBeHidden();
});

const onDisk = (page: Page): Promise<unknown> => page.evaluate(() => window.__claudeUiFixture.settings.json);

test('a mistake in plugins shows under its group and marks the Plugins section', async ({ app, page }) => {
  await app.boot({ settings: settingsFileWith('settings.json', { plugins: { 'acme/tickets': { enabled: 'no' } } }) });
  const dialog = await openSettings(page, 'Plugins');
  await expect(dialog.getByRole('tab', { name: 'Plugins' })).toHaveClass(/\bhas-mistake\b/);
  await expect(dialog.locator('#settings-plugins-problems')).toHaveText('What plugins in settings.json changes is not used, so every plugin is in force: acme/tickets.enabled is not true or false.');
});

test('each plugin left out shows with why under the group, after a mistake in plugins, and marks the Plugins section', async ({ app, page }) => {
  const leftOut = [
    { name: 'acme/tracker', why: 'it requires acme/tickets, which no plugin is named' },
    { name: 'plugins/todo/', why: 'a plugin sits in a folder of its vendor, plugins/<vendor>/<name>/; move it into one, such as plugins/acme/todo/' },
  ];
  await app.boot({ pluginsLeftOut: leftOut, settings: settingsFileWith('settings.json', { plugins: { 'acme/tickets': { enabled: 'no' } } }) });
  const dialog = await openSettings(page, 'Plugins');
  await expect(dialog.getByRole('tab', { name: 'Plugins' })).toHaveClass(/\bhas-mistake\b/);
  await expect(dialog.locator('#settings-plugins-problems > *')).toHaveText([
    'What plugins in settings.json changes is not used, so every plugin is in force: acme/tickets.enabled is not true or false.',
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

const tracker = { name: 'acme/tracker', title: 'Tracker', code: false, options: [{ name: 'ask', kind: 'on-off' as const, default: true, words: 'Ask the tracker about each ticket' }, { name: 'days', kind: 'number' as const }] };
const switchOf = (page: Page): Locator => page.getByRole('switch', { name: 'Ask the tracker about each ticket' });

test('a plugin in force shows by its title with a switch for each on-off option, at its default until the settings give it', async ({ app, page }) => {
  // The parents plugin, which has a switch of its own, is left out, so only the tracker's shows.
  await app.boot({ pluginsInForce: [tracker], pluginsOff: [PARENTS, TABS] });
  const dialog = await openSettings(page, 'Plugins');
  await expect(dialog.locator('.settings-plugin .dialog-label')).toHaveText(['Tracker']);
  await expect(dialog.locator('.settings-plugin [role="switch"]')).toHaveCount(1);
  await expect(switchOf(page)).toBeChecked();
});

test('the plugins sit by title, whatever its capitals and whoever ships them, each with the name settings.json knows it by', async ({ app, page }) => {
  const titled = (name: string, title: string): typeof tracker => ({ ...tracker, name, title });
  await app.boot({ pluginsInForce: [titled('acme/z', 'Zebra'), titled('acme/b', 'badges'), titled('acme/two', 'Alarm'), titled('acme/one', 'Alarm')], pluginsOff: [PARENTS] });
  const dialog = await openSettings(page, 'Plugins');
  await expect(dialog.locator('.settings-plugin .dialog-label')).toHaveText(['Alarm', 'Alarm', 'badges', 'Tabs', 'Zebra']);
  await expect(dialog.locator('.settings-plugin-name')).toHaveText(['acme/one', 'acme/two', 'acme/b', TABS, 'acme/z']);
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
  await app.boot({ pluginsInForce: [tracker], settings: settingsFileWith('settings.json', { plugins: { 'acme/tickets': { enabled: false }, 'acme/tracker': { enabled: 'no' } } }) });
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

const asideOptions = {
  name: 'acme/aside',
  title: 'Aside',
  code: false,
  options: [
    { name: 'news', kind: 'choice' as const, values: ['show', 'wait'], default: 'show', words: 'News while away' },
    { name: 'choices', kind: 'list' as const, default: ['tomorrow', 'whenever'], words: 'The choices' },
    { name: 'time', kind: 'text' as const, default: '09:00', words: 'Time of day' },
    { name: 'rows', kind: 'list' as const, fields: [{ name: 'id', kind: 'text' as const }], words: 'Rows' },
    { name: 'days', kind: 'number' as const, words: 'Days' },
  ],
};
/** A plugin option's control by its words exactly, since the app's own settings carry longer words that hold them. */
const optionField = (dialog: Locator, words: string): Locator => dialog.getByLabel(words, { exact: true });

test('a choice, a text and a list of texts each get a control at their defaults; a number and a list of objects get none', async ({ app, page }) => {
  await app.boot({ pluginsInForce: [asideOptions], pluginsOff: [TABS] });
  const dialog = await openSettings(page, 'Plugins');
  await expect(dialog.locator('.settings-plugin-option .dialog-detail')).toHaveText(['News while away', 'The choices', 'Time of day']);
  await expect(optionField(dialog, 'News while away')).toHaveValue('show');
  await expect(optionField(dialog, 'The choices')).toHaveValue('tomorrow, whenever');
  await expect(optionField(dialog, 'Time of day')).toHaveValue('09:00');
  // Emptied, a field shows its default as a hint of what the empty field stands for.
  await expect(optionField(dialog, 'The choices')).toHaveAttribute('placeholder', 'tomorrow, whenever');
});

test('a changed choice, text and list save as values, and back at their defaults or emptied they are taken out again', async ({ app, page }) => {
  await app.boot({ pluginsInForce: [asideOptions], settings: settingsFileWith('settings.json', { plugins: { 'acme/aside': { options: { days: 3 } } } }) });
  let dialog = await openSettings(page, 'Plugins');
  await optionField(dialog, 'News while away').selectOption('wait');
  await optionField(dialog, 'The choices').fill('in 2h,  next monday , ');
  await optionField(dialog, 'Time of day').fill('08:30');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect.poll(() => onDisk(page)).toEqual({ plugins: { 'acme/aside': { options: { days: 3, news: 'wait', choices: ['in 2h', 'next monday'], time: '08:30' } } } });

  dialog = await openSettings(page, 'Plugins');
  await expect(optionField(dialog, 'The choices')).toHaveValue('in 2h, next monday');
  await optionField(dialog, 'News while away').selectOption('show');
  await optionField(dialog, 'The choices').fill('');
  await optionField(dialog, 'Time of day').fill('09:00');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect.poll(() => onDisk(page)).toEqual({ plugins: { 'acme/aside': { options: { days: 3 } } } });
});

test('plugins switched off in settings.json show no mistake', async ({ app, page }) => {
  await app.boot({ settings: settingsFileWith('settings.json', { plugins: { 'acme/tickets': { enabled: false } } }) });
  const dialog = await openSettings(page, 'Plugins');
  await expect(dialog.getByRole('tab', { name: 'Plugins' })).not.toHaveClass(/\bhas-mistake\b/);
  await expect(dialog.locator('#settings-plugins-problems')).toHaveText('');
});
