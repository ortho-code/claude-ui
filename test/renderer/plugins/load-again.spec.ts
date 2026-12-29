import type { Locator, Page } from '@playwright/test';
import type { PluginAsk } from '../../../src/shared/command';
import type { PluginWindow } from '../../../src/shared/plugins/window';
import { expect, TABS_WINDOW, test, type App } from '../support/harness';
import { fixturePluginBase } from '../support/fixture-plugins';
import { openSettings } from '../support/settings';

// A plugin's window code gets its newest code on a fresh start alone: Load again on its error line or in Settings, another window's, or coming into force again; a change on disk loads nothing by itself.

const plugin = (name: string, more: Partial<PluginWindow> = {}): PluginWindow => ({ name, title: 'Draft', requires: [], recommends: [], unread: null, base: fixturePluginBase(name), window: { entry: 'window.js', styles: ['window.css'], api: 1, start: true }, opens: null, bundled: false, panelTypes: [], main: false, tokens: {}, marks: [], ...more });
const DRAFT = plugin('acme/draft');

/** The draft's files as they are on disk, which a check changes: its module shows the word its import gives on the page, and `said` runs in its `activate`. */
interface Disk {
  word: string;
  said: string;
  css: string;
}

/** Serve the draft from `disk`, whatever load asks for it. */
async function draftOn(page: Page, disk: Disk): Promise<void> {
  const js = (body: string): { contentType: string; body: string } => ({ contentType: 'text/javascript; charset=utf-8', body });
  await page.route('**/plugin-folders/acme/draft/**/window.js', (route) => route.fulfill(js(`import { word } from './lib/word.js';\nexport function activate(app) { ${disk.said}; document.body.dataset.draft = word; const button = document.createElement('button'); button.textContent = 'Break'; button.onclick = () => { throw new Error('the draft broke'); }; document.body.append(button); window.draftButton = button; }\nexport function deactivate() { delete document.body.dataset.draft; window.draftButton?.remove(); }`)));
  await page.route('**/plugin-folders/acme/draft/**/word.js', (route) => route.fulfill(js(`export const word = ${JSON.stringify(disk.word)};`)));
  await page.route('**/plugin-folders/acme/draft/**/window.css', (route) => route.fulfill({ contentType: 'text/css', body: disk.css }));
}

const drawn = (page: Page): Promise<string | undefined> => page.evaluate(() => document.body.dataset.draft);
const note = (page: Page): Locator => page.locator('.panel-note');
const again = (page: Page): Locator => note(page).getByRole('button', { name: 'Load again' });
/** Have the draft throw from a listener of its own. */
const breakIt = (page: Page): Promise<void> => page.evaluate(() => (window as unknown as { draftButton: HTMLButtonElement }).draftButton.click());

async function bootDraft(app: App, page: Page, more: Partial<Disk> = {}, windows: PluginWindow[] = [DRAFT]): Promise<Disk> {
  const disk: Disk = { word: 'first', said: '', css: ':root { --draft: 1px; }', ...more };
  await draftOn(page, disk);
  await app.boot({ pluginWindows: windows, pluginsInForce: windows.map(({ name }) => ({ name, title: 'Draft', options: [], code: true, about: { version: '1.0.0', description: null, author: null, adds: [], requires: [] } })) });
  return disk;
}

test('Load again in Settings takes a plugin’s newest code, its imports and stylesheets with it, where a change on disk alone loads nothing', async ({ app, page }) => {
  const disk = await bootDraft(app, page);
  await expect.poll(() => drawn(page)).toBe('first');
  Object.assign(disk, { word: 'second', css: ':root { --draft: 2px; }' });
  // Main tells of the plugins again on a change in the config folder.
  await app.emit('onPluginWindows', [TABS_WINDOW, DRAFT]);
  const dialog = await openSettings(page, 'Plugins');
  expect(await drawn(page)).toBe('first');
  const block = dialog.locator('.settings-plugin[data-plugin="acme/draft"]');
  await block.getByRole('button', { name: 'Load again' }).click();
  await expect(block.getByRole('status')).toHaveText('Loaded.');
  expect(await drawn(page)).toBe('second');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--draft'))).toBe('2px');
  await expect(page.locator('link[href*="acme/draft"]')).toHaveCount(1);
  expect(await app.calls('loadPluginAgain')).toEqual([['acme/draft']]);
});

test('a plugin that did not load says why under the window and in Settings, and its line goes once it loads well', async ({ app, page }) => {
  const disk = await bootDraft(app, page, { said: "throw new Error('half done')" });
  await expect(note(page)).toContainText('acme/draft threw in activate: half done');
  // Told of again, as after a save, it is not tried again, so it is not switched off for a second throw.
  await app.emit('onPluginWindows', [TABS_WINDOW, DRAFT]);
  const dialog = await openSettings(page, 'Plugins');
  const block = dialog.locator('.settings-plugin[data-plugin="acme/draft"]');
  const problem = block.locator('.settings-plugin-problems');
  await expect(problem).toHaveText('acme/draft threw in activate: half done');
  await expect(dialog.getByRole('tab', { name: 'Plugins' })).toHaveClass(/\bhas-mistake\b/);
  // Two versions broken within a minute are each a first throw.
  await block.getByRole('button', { name: 'Load again' }).click();
  await expect(block.getByRole('status')).toHaveText('Not loaded.');
  await expect(problem).toHaveText('acme/draft threw in activate: half done');
  disk.said = '';
  await block.getByRole('button', { name: 'Load again' }).click();
  await expect(block.getByRole('status')).toHaveText('Loaded.');
  await expect(note(page)).toHaveCount(0);
  await expect(problem).toHaveText('');
  await expect(dialog.getByRole('tab', { name: 'Plugins' })).not.toHaveClass(/\bhas-mistake\b/);
  expect(await drawn(page)).toBe('first');
});

test('a problem of a plugin while Settings is open shows in its block, takes “Loaded.” back and keeps the field being typed in, and Only what differs shows it too', async ({ app, page }) => {
  const asking = { name: 'acme/asking', title: 'Asking', code: false, about: { version: '1.0.0', description: null, author: null, adds: [], requires: [] }, options: [{ name: 'time', kind: 'text' as const, words: 'Time of day' }] };
  await draftOn(page, { word: 'first', said: '', css: '' });
  await app.boot({ pluginWindows: [DRAFT], pluginsInForce: [{ name: 'acme/draft', title: 'Draft', options: [], code: true, about: { version: '1.0.0', description: null, author: null, adds: [], requires: [] } }, asking] });
  await expect.poll(() => drawn(page)).toBe('first');
  const dialog = await openSettings(page, 'Plugins');
  const block = dialog.locator('.settings-plugin[data-plugin="acme/draft"]');
  await block.getByRole('button', { name: 'Load again' }).click();
  await expect(block.getByRole('status')).toHaveText('Loaded.');
  await dialog.getByRole('switch', { name: 'Only what differs' }).check();
  await expect(block).toBeHidden();
  await dialog.getByRole('switch', { name: 'Only what differs' }).uncheck();
  const field = dialog.getByLabel('Time of day', { exact: true });
  await field.fill('08:');
  await breakIt(page);
  await expect(block.locator('.settings-plugin-problems')).toContainText('the draft broke');
  await expect(block.getByRole('status')).toHaveText('');
  await expect(dialog.getByRole('tab', { name: 'Plugins' })).toHaveClass(/\bhas-mistake\b/);
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('08:');
  await dialog.getByRole('switch', { name: 'Only what differs' }).check();
  await expect(block).toBeVisible();
});

test('a plugin switched off after throwing twice stays off through a save, comes back by Load again on its line, and is switched off again by two more throws', async ({ app, page }) => {
  await bootDraft(app, page);
  await expect.poll(() => drawn(page)).toBe('first');
  const twice = async (): Promise<void> => {
    await breakIt(page);
    await expect(note(page)).toContainText('acme/draft threw in code of its own');
    await breakIt(page);
    await expect(note(page)).toContainText('so it is stopped until you load it again or the app starts again.');
    expect(await drawn(page)).toBeUndefined();
  };
  await twice();
  await app.emit('onPluginWindows', [TABS_WINDOW, DRAFT]);
  await expect(again(page)).toBeVisible();
  expect(await drawn(page)).toBeUndefined();
  await again(page).click();
  await expect.poll(() => drawn(page)).toBe('first');
  await expect(note(page)).toHaveCount(0);
  await twice();
});

test('a plugin switched off after throwing twice comes back with its newest code once it is switched off and on in the settings', async ({ app, page }) => {
  const disk = await bootDraft(app, page);
  await expect.poll(() => drawn(page)).toBe('first');
  await breakIt(page);
  await breakIt(page);
  await expect(again(page)).toBeVisible();
  disk.word = 'second';
  await app.emit('onPluginWindows', [TABS_WINDOW]);
  await expect(note(page)).toHaveCount(0);
  await app.emit('onPluginWindows', [TABS_WINDOW, DRAFT]);
  await expect.poll(() => drawn(page)).toBe('second');
});

test('a plugin that went out with the one it requires is loaded again after it', async ({ app, page }) => {
  const LEANING = plugin('acme/leaning', { requires: ['acme/draft'], window: { entry: 'window.js', styles: [], api: 1, start: false } });
  await page.route('**/plugin-folders/acme/leaning/**/window.js', (route) => route.fulfill({ contentType: 'text/javascript; charset=utf-8', body: "export function activate() { document.body.dataset.leaning = 'in'; }\nexport function deactivate() { delete document.body.dataset.leaning; }" }));
  const leaning = (): Promise<string | undefined> => page.evaluate(() => document.body.dataset.leaning);
  await bootDraft(app, page, {}, [DRAFT, LEANING]);
  await expect.poll(() => drawn(page)).toBe('first');
  expect(await leaning()).toBeUndefined();
  // A window of its own opening is what needs its code here.
  await app.emit('onPluginWindowList', 'acme/leaning', [{ id: 7, focusedAt: 1, raisedAt: 1 }]);
  await expect.poll(leaning).toBe('in');
  await breakIt(page);
  await breakIt(page);
  await expect(again(page)).toBeVisible();
  expect(await leaning()).toBeUndefined();
  await again(page).click();
  await expect.poll(leaning).toBe('in');
});

test('a file of its window code that is not there is named, and Load again loads it once it is', async ({ app, page }) => {
  await bootDraft(app, page, {}, [{ ...DRAFT, unread: 'plugins/acme/draft/plugin.json: window names window.js, which could not be read: ENOENT' }]);
  await expect(note(page)).toContainText('acme/draft is not loaded: plugins/acme/draft/plugin.json: window names window.js, which could not be read: ENOENT');
  await app.emit('onLoadPluginAgain', 'acme/draft', [TABS_WINDOW, DRAFT]);
  await expect.poll(() => drawn(page)).toBe('first');
  await expect(note(page)).toHaveCount(0);
});

test('a plugin takes back the problem it said of its own, the app’s word on it staying', async ({ app, page }) => {
  await bootDraft(app, page, { said: "window.sayDraft = (text) => app.problem(text); app.problem('its list is empty')" });
  await expect(note(page)).toHaveText('acme/draft: its list is empty');
  await breakIt(page);
  await expect(note(page)).toContainText('the draft broke');
  await page.evaluate(() => (window as unknown as { sayDraft: (text: string | null) => void }).sayDraft(null));
  await expect(note(page)).not.toContainText('its list is empty');
  await expect(note(page)).toContainText('the draft broke');
});

/** Boot the draft with an `activate` that waits for `goOn` while its word is first, and then listens to its parts beside the sessions, and have it loaded again meanwhile. */
async function bootWaiting(app: App, page: Page): Promise<Disk> {
  const disk = await bootDraft(app, page, { said: "const listen = () => app.sessionData.watch(() => (window.heardDraft = [...(window.heardDraft ?? []), word])); if (word === 'first') return new Promise((resolve) => (window.goOn = resolve)).then(listen); listen()" });
  await page.waitForFunction(() => typeof (window as unknown as { goOn?: unknown }).goOn === 'function');
  disk.word = 'second';
  await app.emit('onLoadPluginAgain', 'acme/draft', [TABS_WINDOW, DRAFT]);
  return disk;
}
const goOn = (page: Page): Promise<void> => page.evaluate(() => (window as unknown as { goOn: () => void }).goOn());
/** Which loads of the draft hear a change of its parts beside the sessions. */
async function hearing(app: App, page: Page): Promise<string[] | undefined> {
  await app.emit('onPluginSessions', { parts: { 'acme/draft': { someone: { at: Math.random() } } }, own: {}, fields: [], holds: [], sorts: [], groupings: [], nestings: [] });
  return page.evaluate(() => (window as unknown as { heardDraft?: string[] }).heardDraft);
}

test('Load again while a plugin is still starting waits for that start, which then lets go of its stylesheet and of what it registered', async ({ app, page }) => {
  await bootWaiting(app, page);
  expect(await drawn(page)).toBeUndefined();
  await goOn(page);
  await expect.poll(() => drawn(page)).toBe('second');
  await expect(page.locator('link[href*="acme/draft"]')).toHaveCount(1);
  expect(await hearing(app, page)).toEqual(['second']);
});

test('Load again goes on without a start that never ends, saying so in the log', async ({ app, page }) => {
  await bootWaiting(app, page);
  await expect.poll(() => drawn(page)).toBe('second');
  expect((await app.calls('log')).filter(([, area, line]) => area === 'plugin' && String(line).includes('so its fresh start went on without it'))).toHaveLength(1);
});

test('a plugin requiring one that did not load has it tried again by Load again alone, and comes back with it after a failed one', async ({ app, page }) => {
  const LEANING = plugin('acme/leaning', { requires: ['acme/draft'], window: { entry: 'window.js', styles: [], api: 1, start: true } });
  await page.route('**/plugin-folders/acme/leaning/**/window.js', (route) => route.fulfill({ contentType: 'text/javascript; charset=utf-8', body: "export function activate() { document.body.dataset.leaning = 'in'; }\nexport function deactivate() { delete document.body.dataset.leaning; }" }));
  const leaning = (): Promise<string | undefined> => page.evaluate(() => document.body.dataset.leaning);
  const disk = await bootDraft(app, page, { said: "window.tries = (window.tries ?? 0) + 1; throw new Error('half done')" }, [DRAFT, LEANING]);
  await expect(note(page)).toContainText('acme/leaning is not loaded: it requires acme/draft, whose window code is not loaded.');
  await app.emit('onPluginWindows', [TABS_WINDOW, DRAFT, LEANING]);
  // Time enough for the load a telling would start, its module held by the window already.
  expect(await page.evaluate(() => new Promise((resolve) => setTimeout(() => resolve((window as unknown as { tries: number }).tries), 200)))).toBe(1);
  await again(page).click();
  await expect.poll(async () => (await app.calls('loadPluginAgain')).length).toBe(1);
  await expect(note(page)).toContainText('acme/draft threw in activate: half done');
  await expect(note(page)).not.toContainText('switched off');
  disk.said = '';
  await again(page).click();
  await expect.poll(leaning).toBe('in');
  await expect(note(page)).toHaveCount(0);
});

test('main’s asks for the claude-ui command load a plugin afresh and say why one is not loaded, and waiting for one that failed does not try it again', async ({ app, page }) => {
  const disk = await bootDraft(app, page);
  await expect.poll(() => drawn(page)).toBe('first');
  const answered = async (ask: PluginAsk): Promise<unknown> => {
    await app.emit('onPluginAsk', ask);
    const mine = async (): Promise<unknown[] | undefined> => (await app.calls('answerPluginAsk')).find(([id]) => id === ask.id);
    await expect.poll(mine).toBeDefined();
    return (await mine())![1];
  };
  disk.word = 'second';
  expect(await answered({ id: 1, name: 'acme/draft', load: 'awaited' })).toEqual({ problem: null, problems: {} });
  expect(await drawn(page)).toBe('first');
  expect(await answered({ id: 2, name: 'acme/draft', load: 'afresh' })).toEqual({ problem: null, problems: {} });
  expect(await drawn(page)).toBe('second');
  disk.said = "window.tries = (window.tries ?? 0) + 1; throw new Error('half done')";
  const threw = 'acme/draft threw in activate: half done';
  const failed = { problem: threw, problems: { 'acme/draft': [threw] } };
  expect(await answered({ id: 3, name: 'acme/draft', load: 'afresh' })).toEqual(failed);
  expect(await answered({ id: 4, name: 'acme/draft', load: 'awaited' })).toEqual(failed);
  expect(await answered({ id: 5, name: null, load: null })).toEqual({ ...failed, problem: null });
  expect(await page.evaluate(() => (window as unknown as { tries: number }).tries)).toBe(1);
});

test('a window of a plugin’s own drops its code as it is switched off, and takes the newest once it is on again', async ({ app, page }) => {
  const disk: Disk = { word: 'first', said: '', css: '' };
  await draftOn(page, disk);
  await app.bootPluginWindow({ plugin: 'acme/draft', id: 7, data: null }, { pluginWindows: [DRAFT] });
  await expect.poll(() => drawn(page)).toBe('first');
  disk.word = 'second';
  await app.emit('onPluginWindows', []);
  await expect(note(page)).toHaveText('acme/draft has no window code in use.');
  expect(await drawn(page)).toBeUndefined();
  await app.emit('onPluginWindows', [DRAFT]);
  await expect.poll(() => drawn(page)).toBe('second');
  await expect(note(page)).toHaveCount(0);
});
