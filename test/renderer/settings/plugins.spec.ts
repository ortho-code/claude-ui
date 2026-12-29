import type { Locator, Page } from '@playwright/test';
import { settingsFileWith } from '../support/fixture';
import { expect, test } from '../support/harness';
import type { PluginAbout, PluginNotInForce } from '../../../src/shared/plugins/settings';
import { PARENTS } from '../../../src/shared/plugins/parents';
import { TABS } from '../../../src/shared/plugins/tabs';
import { openSettings } from '../support/settings';

// Which plugins are switched off is `plugins` in settings.json; Settings' Plugins section has a switch for each, says what is wrong with it, has a block for each plugin, in force or not, and draws a control for each option of a plugin in force that it can draw.

test('what settings.json holds of the plugins shows in a popover on a press of the i beside the first line, and goes on another', async ({ app, page }) => {
  await app.boot();
  const dialog = await openSettings(page, 'Plugins');
  const [more, about] = [dialog.getByRole('button', { name: 'About plugins in settings.json' }), page.getByRole('dialog', { name: 'About plugins in settings.json' })];
  await expect(about).toHaveCount(0);
  await more.click();
  await expect(about).toContainText('Switched off, what a plugin adds goes');
  await expect(more).toHaveAttribute('aria-expanded', 'true');
  await more.click();
  await expect(about).toHaveCount(0);
  await expect(more).toHaveAttribute('aria-expanded', 'false');
});

const ABOUT: PluginAbout = { version: '1.4.0', description: 'Your tickets beside the sessions.', author: 'Acme', adds: ['links to tickets', 'the view Tickets'], requires: [] };
const blockOf = (dialog: Locator, name: string): Locator => dialog.locator(`.settings-plugin[data-plugin="${name}"]`);
const onDisk = (page: Page): Promise<unknown> => page.evaluate(() => window.__claudeUiFixture.settings.json);

test('a mistake in plugins shows under its group and marks the Plugins section', async ({ app, page }) => {
  await app.boot({ settings: settingsFileWith('settings.json', { plugins: { 'acme/tickets': { enabled: 'no' } } }) });
  const dialog = await openSettings(page, 'Plugins');
  await expect(dialog.getByRole('tab', { name: 'Plugins' })).toHaveClass(/\bhas-mistake\b/);
  await expect(dialog.locator('#settings-plugins-problems')).toHaveText('What plugins in settings.json changes is not used, so every plugin stays on: acme/tickets.enabled is not true or false.');
});

test('a plugin left out says why in its own block, what is no plugin says so under the list, and each marks the Plugins section', async ({ app, page }) => {
  const tracker = { name: 'acme/tracker', why: 'it requires acme/tickets, which no plugin is named' };
  const folder = { name: 'plugins/todo/', why: 'a plugin sits in a folder of its vendor, plugins/<vendor>/<name>/; move it into one, such as plugins/acme/todo/' };
  await app.boot({
    pluginsLeftOut: [tracker, folder],
    pluginsNotInForce: [{ ...tracker, title: 'acme/tracker', about: null, off: false }],
    settings: settingsFileWith('settings.json', { plugins: { 'acme/tickets': { enabled: 'no' } } }),
  });
  const dialog = await openSettings(page, 'Plugins');
  await expect(dialog.getByRole('tab', { name: 'Plugins' })).toHaveClass(/\bhas-mistake\b/);
  await expect(blockOf(dialog, 'acme/tracker').locator('.dialog-error')).toHaveText('Not working: it requires acme/tickets, which no plugin is named');
  // Its manifest may not read, so its name alone is known.
  await expect(blockOf(dialog, 'acme/tracker').getByRole('button')).toHaveCount(0);
  await expect(dialog.locator('#settings-plugins-problems > *')).toHaveText([
    'What plugins in settings.json changes is not used, so every plugin stays on: acme/tickets.enabled is not true or false.',
    'plugins/todo/ is not working: a plugin sits in a folder of its vendor, plugins/<vendor>/<name>/; move it into one, such as plugins/acme/todo/',
  ]);
});

test('a plugin left out marks the Plugins section with nothing wrong in plugins itself', async ({ app, page }) => {
  const tracker = { name: 'acme/tracker', why: 'it requires acme/tickets, which is switched off' };
  await app.boot({ pluginsLeftOut: [tracker], pluginsNotInForce: [{ ...tracker, title: 'Tracker', about: ABOUT, off: false }] });
  const dialog = await openSettings(page, 'Plugins');
  await expect(dialog.getByRole('tab', { name: 'Plugins' })).toHaveClass(/\bhas-mistake\b/);
  await expect(dialog.locator('#settings-plugins-problems')).toHaveText('');
});

test('a plugin switched off keeps its place, says it is off, and marks nothing, a mistake in it said quietly', async ({ app, page }) => {
  await app.boot({
    settings: settingsFileWith('settings.json', { plugins: { 'acme/abacus': { enabled: false }, 'acme/zither': { enabled: false } } }),
    pluginsInForce: [tracker],
    pluginsOff: [PARENTS, TABS],
    pluginsNotInForce: [
      { name: 'acme/abacus', title: 'Abacus', about: ABOUT, off: true, why: null },
      { name: 'acme/zither', title: 'acme/zither', about: null, off: true, why: 'its plugin.json does not parse' },
    ],
  });
  const dialog = await openSettings(page, 'Plugins');
  await expect(dialog.locator('.settings-plugin .dialog-label')).toHaveText(['Abacus', 'acme/zither', 'Tracker']);
  await expect(dialog.getByRole('switch', { name: 'Abacus' })).not.toBeChecked();
  await expect(blockOf(dialog, 'acme/zither')).toContainText('Would not work if switched on: its plugin.json does not parse');
  await expect(dialog.locator('.settings-plugin .dialog-error')).toHaveCount(0);
  await expect(dialog.getByRole('tab', { name: 'Plugins' })).not.toHaveClass(/\bhas-mistake\b/);
});

test('the i beside a plugin opens what it is, what it adds and who made it, over the list, and Esc shuts that alone', async ({ app, page }) => {
  await app.boot({ pluginsInForce: [{ ...tracker, about: ABOUT }], pluginsNotInForce: [{ name: 'acme/abacus', title: 'Abacus', about: ABOUT, off: true, why: null }] });
  const dialog = await openSettings(page, 'Plugins');
  const block = blockOf(dialog, 'acme/tracker');
  await expect(block.locator('.settings-plugin-version')).toHaveText('1.4.0');
  const height = (await block.boundingBox())!.height;
  await dialog.getByRole('button', { name: 'About Tracker' }).click();
  const about = page.getByRole('dialog', { name: 'About Tracker' });
  await expect(about.locator('p')).toHaveText(['Your tickets beside the sessions.', 'Adds links to tickets · the view Tickets', 'By Acme']);
  await expect(about).toBeInViewport({ ratio: 1 });
  expect((await block.boundingBox())!.height).toBe(height);
  await page.keyboard.press('Escape');
  await expect(about).toHaveCount(0);
  await expect(dialog).toBeVisible();

  // Another's opens in its place, and says first that its plugin is off.
  await dialog.getByRole('button', { name: 'About Tracker' }).click();
  await dialog.getByRole('button', { name: 'About Abacus' }).click();
  await expect(about).toHaveCount(0);
  const off = page.getByRole('dialog', { name: 'About Abacus' });
  await expect(off.locator('p').first()).toHaveText('Off now. When it is on:');
  await dialog.getByRole('heading', { name: 'Plugins' }).click();
  await expect(off).toHaveCount(0);
});

test('an explanation stays open while something else scrolls, and shuts as the list under it does or a button that cannot act is pressed', async ({ app, page }) => {
  await app.boot({ pluginsNotInForce: Array.from({ length: 30 }, (_, at) => ({ name: `acme/p${at}`, title: `Plugin ${at}`, about: ABOUT, off: true, why: null })) });
  const dialog = await openSettings(page, 'Plugins');
  const more = dialog.getByRole('button', { name: 'About Plugin 0' });
  const about = page.getByRole('dialog', { name: 'About Plugin 0' });
  await more.click();
  await page.evaluate(async () => {
    const terminal = document.createElement('div');
    terminal.style.cssText = 'position:fixed;top:0;left:0;width:20px;height:20px;overflow:auto';
    terminal.innerHTML = '<div style="height:200px"></div>';
    document.body.append(terminal);
    const scrolled = new Promise((resolve) => terminal.addEventListener('scroll', resolve, { once: true }));
    terminal.scrollTop = 50;
    await scrolled;
  });
  await expect(about).toBeVisible();

  const save = (await dialog.getByRole('button', { name: 'Save' }).boundingBox())!;
  await page.mouse.click(save.x + save.width / 2, save.y + save.height / 2);
  await expect(about).toHaveCount(0);

  await more.click();
  await expect(about).toBeVisible();
  await dialog.getByText('acme/p2', { exact: true }).hover();
  await page.mouse.wheel(0, 200);
  await expect(about).toHaveCount(0);
});

const tracker = { name: 'acme/tracker', title: 'Tracker', code: false, about: { version: '1.0.0', description: null, author: null, adds: [], requires: [] }, options: [{ name: 'ask', kind: 'on-off' as const, default: true, words: 'Ask the tracker about each ticket' }, { name: 'days', kind: 'number' as const }] };
const switchOf = (page: Page): Locator => page.getByRole('switch', { name: 'Ask the tracker about each ticket' });

test('a plugin in force shows by its title with a switch for each on-off option, at its default until the settings give it', async ({ app, page }) => {
  // The parents plugin, which has a switch of its own, is left out, so only the tracker's shows.
  await app.boot({ pluginsInForce: [tracker], pluginsOff: [PARENTS, TABS] });
  const dialog = await openSettings(page, 'Plugins');
  await expect(dialog.locator('.settings-plugin .dialog-label')).toHaveText(['Tracker']);
  // Its own, and its option's.
  await expect(dialog.locator('.settings-plugin [role="switch"]')).toHaveCount(2);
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
  const dialog = await openSettings(page, 'Plugins');
  await expect(switchOf(page)).toBeDisabled();
  await expect(pluginSwitchOf(dialog, 'Tracker')).toBeDisabled();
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

const tickets = { name: 'acme/tickets', title: 'Tickets', code: false, options: [], about: ABOUT };
const needs = (name: string, title: string, requires: string[]): typeof tickets => ({ ...tickets, name, title, about: { ...ABOUT, requires } });
const pluginSwitchOf = (dialog: Locator, title: string): Locator => dialog.getByRole('switch', { name: title, exact: true });

test('a plugin switched off waits for Save, keeps its options in the file, and Cancel or the switch put back leaves nothing to save', async ({ app, page }) => {
  await app.boot({ pluginsInForce: [tracker], settings: settingsFileWith('settings.json', { plugins: { 'acme/tracker': { options: { ask: false } } } }) });
  let dialog = await openSettings(page, 'Plugins');
  const save = dialog.getByRole('button', { name: 'Save' });
  await pluginSwitchOf(dialog, 'Tracker').click();
  await expect(pluginSwitchOf(dialog, 'Tracker')).toBeFocused();
  await expect(switchOf(page)).toBeHidden();
  await expect(dialog.getByRole('tab', { name: 'Plugins' })).toHaveClass(/\bhas-change\b/);
  await pluginSwitchOf(dialog, 'Tracker').click();
  await expect(switchOf(page)).toBeVisible();
  await expect(save).toBeDisabled();

  await pluginSwitchOf(dialog, 'Tracker').uncheck();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  expect(await onDisk(page)).toEqual({ plugins: { 'acme/tracker': { options: { ask: false } } } });

  dialog = await openSettings(page, 'Plugins');
  await expect(pluginSwitchOf(dialog, 'Tracker')).toBeChecked();
  // An option changed and the plugin switched off go in one save.
  await switchOf(page).check();
  await pluginSwitchOf(dialog, 'Tracker').uncheck();
  await save.click();
  await expect.poll(() => onDisk(page)).toEqual({ plugins: { 'acme/tracker': { enabled: false } } });
});

test('a plugin switched on again is taken out of the file', async ({ app, page }) => {
  await app.boot({ pluginsNotInForce: [{ name: 'acme/tickets', title: 'Tickets', about: ABOUT, off: true, why: null }], settings: settingsFileWith('settings.json', { plugins: { 'acme/tickets': { enabled: false } } }) });
  const dialog = await openSettings(page, 'Plugins');
  await expect(pluginSwitchOf(dialog, 'Tickets')).not.toBeChecked();
  await pluginSwitchOf(dialog, 'Tickets').check();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect.poll(() => onDisk(page)).toEqual({ plugins: {} });
});

test('switching off a plugin others need names those that stop with it, less each one switched off itself', async ({ app, page }) => {
  await app.boot({ pluginsInForce: [tickets, needs('acme/board', 'Board', ['acme/tickets']), needs('acme/chart', 'Chart', ['acme/board'])] });
  const dialog = await openSettings(page, 'Plugins');
  const said = blockOf(dialog, 'acme/tickets').locator('.dialog-error');
  await expect(said).toHaveCount(0);
  await pluginSwitchOf(dialog, 'Tickets').uncheck();
  await expect(said).toHaveText('Board and Chart need this plugin, so they stop working too.');
  await pluginSwitchOf(dialog, 'Chart').uncheck();
  await expect(said).toHaveText('Board needs this plugin, so Board stops working too.');
  await pluginSwitchOf(dialog, 'Board').uncheck();
  await expect(said).toHaveCount(0);
});

test('a plugin whose requirement is off says so in red, until that one is switched on or it is switched off itself', async ({ app, page }) => {
  const board = { name: 'acme/board', why: 'it requires acme/tickets, which is switched off' };
  await app.boot({
    settings: settingsFileWith('settings.json', { plugins: { 'acme/tickets': { enabled: false }, 'acme/chart': { enabled: false } } }),
    pluginsLeftOut: [board],
    pluginsNotInForce: [
      { name: 'acme/tickets', title: 'Tickets', about: ABOUT, off: true, why: null },
      { ...board, title: 'Board', about: { ...ABOUT, requires: ['acme/tickets'] }, off: false },
      { name: 'acme/chart', title: 'Chart', about: { ...ABOUT, requires: ['acme/tickets'] }, off: true, why: null },
    ],
  });
  const dialog = await openSettings(page, 'Plugins');
  const said = (name: string): Locator => blockOf(dialog, name).locator('.settings-plugin-state');
  await expect(said('acme/board').locator('.dialog-error')).toHaveText('Not working: it needs Tickets, which is off.');
  await pluginSwitchOf(dialog, 'Chart').check();
  await expect(said('acme/chart').locator('.dialog-error')).toHaveText('It needs Tickets, which is off.');
  // Switching one on leaves the one it needs as it stands.
  await expect(pluginSwitchOf(dialog, 'Tickets')).not.toBeChecked();
  await pluginSwitchOf(dialog, 'Board').uncheck();
  await expect(said('acme/board')).toHaveText('');
  await pluginSwitchOf(dialog, 'Board').check();
  await pluginSwitchOf(dialog, 'Tickets').check();
  await expect(said('acme/board')).toHaveText('');
  await expect(said('acme/chart')).toHaveText('');
});

test('a switch moved says what a plugin would still need, through others, broken or not there, and nothing once all of it works', async ({ app, page }) => {
  const off = (name: string, title: string, requires: string[] = []): PluginNotInForce => ({ name, title, about: { ...ABOUT, requires }, off: true, why: null });
  const broken = { name: 'acme/broken', why: 'its plugin.json does not parse' };
  const chart = { name: 'acme/chart', why: 'it requires acme/board, which is left out' };
  const board = { name: 'acme/board', why: 'it requires acme/tickets, which is switched off' };
  const names = ['acme/tickets', 'acme/deep', 'acme/lost', 'acme/stuck'];
  await app.boot({
    settings: settingsFileWith('settings.json', { plugins: Object.fromEntries(names.map((name) => [name, { enabled: false }])) }),
    pluginsLeftOut: [board, chart, broken],
    pluginsNotInForce: [
      off('acme/tickets', 'Tickets'),
      { ...board, title: 'Board', about: { ...ABOUT, requires: ['acme/tickets'] }, off: false },
      { ...chart, title: 'Chart', about: { ...ABOUT, requires: ['acme/board'] }, off: false },
      off('acme/deep', 'Deep', ['acme/board']),
      off('acme/lost', 'Lost', ['acme/nobody']),
      { ...broken, title: 'acme/broken', about: null, off: false },
      off('acme/stuck', 'Stuck', ['acme/broken']),
    ],
  });
  const dialog = await openSettings(page, 'Plugins');
  const said = (name: string): Locator => blockOf(dialog, name).locator('.settings-plugin-state');
  await expect(said('acme/chart')).toHaveText('Not working: it needs Board, which does not work.');
  for (const title of ['Deep', 'Lost', 'Stuck']) await pluginSwitchOf(dialog, title).check();
  await expect(said('acme/deep')).toHaveText('It needs Board, which does not work.');
  await expect(said('acme/lost')).toHaveText('It needs acme/nobody, which no plugin is named.');
  await expect(said('acme/stuck')).toHaveText('It needs acme/broken, which does not work.');
  await pluginSwitchOf(dialog, 'Tickets').check();
  for (const name of ['acme/board', 'acme/chart', 'acme/deep']) await expect(said(name)).toHaveText('');
});

test('a mistake in a plugin turns quiet as it is switched off', async ({ app, page }) => {
  const zither = { name: 'acme/zither', why: 'its plugin.json does not parse' };
  await app.boot({ pluginsLeftOut: [zither], pluginsNotInForce: [{ ...zither, title: 'acme/zither', about: null, off: false }] });
  const dialog = await openSettings(page, 'Plugins');
  const said = blockOf(dialog, 'acme/zither').locator('.settings-plugin-state p');
  await expect(said).toHaveText('Not working: its plugin.json does not parse');
  await pluginSwitchOf(dialog, 'acme/zither').uncheck();
  await expect(said).toHaveText('Would not work if switched on: its plugin.json does not parse');
  await expect(said).not.toHaveClass(/dialog-error/);
});

const asideOptions = {
  name: 'acme/aside',
  title: 'Aside',
  code: false,
  about: { version: '1.0.0', description: null, author: null, adds: [], requires: [] },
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
