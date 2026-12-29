import type { Locator, Page } from '@playwright/test';
import { PROJECT, settingsFileWith } from '../support/fixture';
import { type App, EDITOR_WINDOW, expect, TABS_WINDOW, test } from '../support/harness';
import { NOTEPAD, NOTES_TYPE } from './notepad';
import { goLive } from '../support/live';
import { menuItem, tab } from '../support/window';
import { here, withLayout } from '../panels/layout/layout';
import { file, summary } from '../support/diffs';
import type { BridgeFixture } from '../support/fixture';

// A plugin's window code: loaded when first needed, here by a file it opens, handed the window API, and taken out again when it goes; a throw from it is said, and a second switches it off for the run.


const notes = `${PROJECT}/notes.txt`;
const broken = `${PROJECT}/throw.txt`;
const empty = `${PROJECT}/empty.txt`;

/** Boot with the notepad in force, `openers` naming it for files, and claude live in the session's tab. */
async function bootNotepad(app: App, page: Page, openers: Record<string, string> = { file: 'acme/notepad' }, more: Partial<BridgeFixture> = {}): Promise<void> {
  await app.boot({ sessions: [here], openSessions: [here.id], activeSession: here.id, history: { [here.id]: [] }, diskFiles: [notes, broken, empty, `${PROJECT}/src/a.ts`], ...more });
  await app.settingsOnDisk(settingsFileWith('settings.json', { openers }));
  await app.emit('onPluginWindows', [EDITOR_WINDOW, TABS_WINDOW, NOTEPAD]);
  await goLive(page, app, tab(page, here.title));
}

/** Print `path` at claude's top left, its screen cleared first, and press it as a link. */
async function pressPath(app: App, page: Page, path: string): Promise<void> {
  expect(await app.emit('onTerminalData', 1, `\x1b[2J\x1b[H${path.slice(PROJECT.length + 1)}`)).toBe(1);
  const screen = (await page.locator('.term.active .xterm-screen').boundingBox())!;
  // Across the terminal first, so a press on the spot of the last one is a new hover xterm finds the link by.
  await page.mouse.move(screen.x + screen.width / 2, screen.y + screen.height / 2);
  await page.mouse.move(screen.x + 4, screen.y + 4);
  await page.mouse.move(screen.x + 6, screen.y + 5);
  await expect(page.locator('#tooltip')).toContainText('Open in the Editor');
  await page.mouse.click(screen.x + 6, screen.y + 5);
}

/** The Editor's view, which opens a file no plugin of the check's is named for. */
const editor = (page: Page): Locator => page.locator('.editor-view');
const imports = (page: Page): Promise<number> => page.evaluate(() => (window as unknown as { notepadImports?: number }).notepadImports ?? 0);
const notepad = (page: Page): Locator => page.locator('.drawer .notepad');

test('a problem a plugin says of its own is named with it under the window', async ({ app, page }) => {
  await bootNotepad(app, page);
  await pressPath(app, page, empty);
  await expect(page.locator('.panel-note').getByText(`acme/notepad: ${empty} is empty`)).toBeVisible();
});

test('a plugin’s window code loads only when first needed, and opens the file it was chosen for, its stylesheet with it', async ({ app, page }) => {
  await bootNotepad(app, page);
  expect(await imports(page)).toBe(0);
  await pressPath(app, page, notes);
  await expect(notepad(page)).toHaveText(`Notepad: ${notes}`);
  expect(await notepad(page).evaluate((el) => getComputedStyle(el).paddingTop)).toBe('12px');
  expect(await imports(page)).toBe(1);
  await expect(editor(page)).toHaveCount(0);
});

test('without openers naming it, a file the app opens itself goes to the Editor, and the plugin is not loaded', async ({ app, page }) => {
  await bootNotepad(app, page, {});
  await pressPath(app, page, notes);
  await expect(editor(page)).toBeVisible();
  expect(await imports(page)).toBe(0);
});

/** What `token` resolves to on the window's root now; empty where it is not set. */
const tokenValue = (page: Page, token: string): Promise<string> => page.evaluate((name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim(), token);

test('a plugin’s own token is set on the window’s root while its code is loaded, and its stylesheet draws with it', async ({ app, page }) => {
  await bootNotepad(app, page);
  expect(await tokenValue(page, '--acme--notepad--note')).toBe('');
  await pressPath(app, page, notes);
  await expect(notepad(page)).toBeVisible();
  const accent = await tokenValue(page, '--accent');
  expect(await tokenValue(page, '--acme--notepad--note')).toBe(accent);
  expect(await notepad(page).evaluate((el) => getComputedStyle(el).color)).toBe(await page.evaluate((colour) => {
    const probe = document.createElement('div');
    probe.style.color = colour;
    document.body.append(probe);
    const drawn = getComputedStyle(probe).color;
    probe.remove();
    return drawn;
  }, accent));
  await app.emit('onPluginWindows', [EDITOR_WINDOW, TABS_WINDOW]);
  await expect.poll(() => tokenValue(page, '--acme--notepad--note')).toBe('');
});

test('a plugin switched off takes back what it registered: its drawer entry goes, and the file opens in the Editor', async ({ app, page }) => {
  await bootNotepad(app, page);
  await pressPath(app, page, notes);
  await expect(notepad(page)).toBeVisible();
  await expect(page.locator('link[href*="fixture-plugins/acme/notepad/~"]')).toHaveCount(1);
  await app.emit('onPluginWindows', [EDITOR_WINDOW, TABS_WINDOW]);
  await expect(notepad(page)).toHaveCount(0);
  await expect(page.locator('link[href*="fixture-plugins/acme/notepad/~"]')).toHaveCount(0);
  await pressPath(app, page, notes);
  await expect(editor(page)).toBeVisible();
});

test('a plugin hears every read of the changes of a checkout it follows, whoever asked for it, and stops following as it goes', async ({ app, page }) => {
  await bootNotepad(app, page, undefined, { diffs: { [PROJECT]: { since: summary({ files: [file('src/a.ts')] }) } } });
  await pressPath(app, page, notes);
  await expect.poll(() => app.calls('followCheckout')).toEqual([[1, PROJECT, 'since']]);
  await expect(notepad(page)).not.toHaveAttribute('data-changes');
  await page.evaluate((root) => window.claudeUi.readCheckout(root, 'since'), PROJECT);
  await expect(notepad(page)).toHaveAttribute('data-changes', 'src/a.ts');
  await app.emit('onPluginWindows', [EDITOR_WINDOW, TABS_WINDOW]);
  await expect.poll(() => app.calls('unfollowCheckout')).toEqual([[1]]);
});

/** Boot with a panel of the notepad's type `notes` beside claude, greeting `greeting`, the notepad in force with its main code. */
async function bootNotesPanel(app: App, greeting: string, more: Partial<BridgeFixture> = {}): Promise<void> {
  const fixture = withLayout({
    version: 2,
    root: {
      id: 'window',
      columns: [
        { id: 'sidebar', size: '320px', panels: [{ id: 'sessions', type: 'sessions' }] },
        { id: 'claude', panels: [{ id: 'cli', type: 'claude' }] },
        { id: 'right', size: '360px', panels: [{ id: 'notes', type: 'acme/notepad/notes', options: { greeting } }] },
      ],
    },
  });
  await app.boot({ ...fixture, layout: { ...fixture.layout, plugins: { types: [NOTES_TYPE], out: [] } }, pluginWindows: [NOTEPAD], pluginMains: { 'acme/notepad': `${NOTEPAD.base}main.js` }, ...more });
}

test('a plugin’s panel is handed its own part of the panel host alone', async ({ app, page }) => {
  await bootNotesPanel(app, 'Hi');
  await expect(page.locator('.plugin-panel .notes')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { notepadHost: string[] }).notepadHost)).toEqual(
    ['bringIntoView', 'data', 'fullScreenButton', 'keepData', 'keepSessionData', 'linkedSessions', 'pickSession', 'pickView', 'prepare', 'setBusy', 'setCount', 'setEnd', 'setFolder', 'setFullScreen', 'setNotes', 'setProblems', 'setRefreshed', 'setStatus', 'setTabs', 'setVacant', 'setViews', 'startSession', 'view', 'where'],
  );
});

test('a plugin’s panel asks its host what is wrong with its options and which folder it goes to', async ({ app, page }) => {
  await bootNotesPanel(app, 'Hi');
  await expect(page.locator('.plugin-panel .notes')).toBeVisible();
  const prepare = (given: Record<string, unknown>): Promise<unknown> =>
    page.evaluate((options) => (window as unknown as { notepadPrepare: (given: Record<string, unknown>) => Promise<unknown> }).notepadPrepare(options), given);
  // The folder it looks from, that of the session on show, and one of its own, which has no name in the header.
  expect(await prepare({})).toEqual({ problems: [], dir: PROJECT, folder: expect.objectContaining({ path: PROJECT, worktree: false }) as unknown });
  expect(await prepare({ cwd: PROJECT })).toEqual({ problems: [], dir: PROJECT, folder: null });
  expect(await prepare({ cwd: '/nowhere' })).toEqual({ problems: ['/nowhere not found.'], dir: null, folder: null });
  expect(await prepare({ colour: 'red' })).toEqual({ problems: [expect.stringContaining('colour') as unknown], dir: null, folder: null });
});

test('a panel of a plugin’s window type loads its plugin’s code as it mounts, and the plugin draws it with its entry’s options', async ({ app, page }) => {
  await bootNotesPanel(app, 'Hi');
  await expect(page.locator('.plugin-panel .notes')).toHaveText('Hi from the notes panel');
  // Its window code called its main code, which answered and sent an event back.
  await expect(page.locator('.plugin-panel .notes')).toHaveAttribute('data-words', '3');
  await expect(page.locator('.plugin-panel .notes')).toHaveAttribute('data-counted', 'one two three');
  // The app's own menu, opened from the kit of its look.
  await page.locator('.plugin-panel .notes').click();
  await menuItem(page, 'Count the words').click();
  await expect(page.locator('.plugin-panel .notes')).toHaveAttribute('data-counted', 'Hi from the notes panel');
  await expect(page.locator('.plugin-panel .notes')).toHaveClass(/\bnotes-on-show\b/);
  // The layout tells it what it tells the app's own panels: the header's Refresh runs it again.
  await page.locator('.panel-header', { has: page.locator('.panel-title', { hasText: /^Notes$/ }) }).getByRole('button', { name: 'Refresh' }).click();
  await expect(page.locator('.plugin-panel .notes')).toHaveAttribute('data-refreshed', '1');
  await expect(page.locator('.panel-header .panel-title', { hasText: /^Notes$/ })).toHaveCount(1);
  expect(await imports(page)).toBe(1);
  // Loaded again, as from another window, it draws its panel afresh.
  await app.emit('onLoadPluginAgain', 'acme/notepad', [EDITOR_WINDOW, TABS_WINDOW, NOTEPAD]);
  await expect.poll(() => imports(page)).toBe(2);
  await expect(page.locator('.plugin-panel .notes')).toHaveText('Hi from the notes panel');
  await expect(page.locator('.plugin-panel .notes')).not.toHaveAttribute('data-refreshed');
  await app.emit('onPluginWindows', [EDITOR_WINDOW, TABS_WINDOW]);
  await expect(page.locator('.plugin-panel')).toHaveText('');
});

test('a plugin’s main code that stops starts again, a second stop within a minute leaves it stopped for the run, and its window code goes on', async ({ app, page }) => {
  await bootNotesPanel(app, 'Hi');
  const panel = page.locator('.plugin-panel .notes');
  await expect(panel).toHaveAttribute('data-words', '3');
  expect(await app.emit('onPluginMainStopped', 'acme/notepad', 'it crashed')).toBe(1);
  await expect(page.locator('.panel-note').getByText("acme/notepad's main code stopped (it crashed), and starts again.")).toBeVisible();
  // Its main code answers again, and what it sends is heard again.
  await panel.click();
  await menuItem(page, 'Count the words').click();
  await expect(panel).toHaveAttribute('data-counted', 'Hi from the notes panel');
  await app.emit('onPluginMainStopped', 'acme/notepad', 'it crashed');
  await expect(page.locator('.panel-note').getByText("acme/notepad's main code stopped again (it crashed), so it stays stopped until you load the plugin again or the app starts again.")).toBeVisible();
  await expect(panel).toHaveText('Hi from the notes panel');
});

test('a plugin whose main code main will not run is told so once, counting as no stop, and has it once main may run it', async ({ app, page }) => {
  await bootNotesPanel(app, 'Hi', { refusedMains: ['acme/notepad'] });
  const panel = page.locator('.plugin-panel .notes');
  const says = (text: string | RegExp): Locator => page.locator('.panel-note').getByText(text);
  await expect(says("acme/notepad's main code does not run: the plugins' host stopped twice within a minute")).toBeVisible();
  await panel.click();
  await menuItem(page, 'Count the words').click();
  await expect(says(/main code stopped/)).toHaveCount(0);
  // Another plugin loaded again lets the host start, which main tells of.
  await page.evaluate(() => window.__claudeUiFixture.refusedMains.splice(0));
  await app.emit('onPluginWindows', [EDITOR_WINDOW, TABS_WINDOW, NOTEPAD]);
  await expect(says(/main code/)).toHaveCount(0);
  await panel.click();
  await menuItem(page, 'Count the words').click();
  await expect(panel).toHaveAttribute('data-counted', 'Hi from the notes panel');
});

test('a plugin switched off hears nothing of its host stopping after', async ({ app, page }) => {
  await bootNotesPanel(app, 'Hi');
  await expect(page.locator('.plugin-panel .notes')).toHaveAttribute('data-words', '3');
  await app.emit('onPluginWindows', [EDITOR_WINDOW, TABS_WINDOW]);
  await expect(page.locator('.plugin-panel')).toHaveText('');
  await app.emit('onPluginMainStopped', 'acme/notepad', 'it crashed');
  await expect(page.locator('.panel-note').getByText(/main code stopped/)).toHaveCount(0);
});

test('a throw from a callback a plugin handed the app’s own menu is named with the plugin under the window, and a second switches it off for the run', async ({ app, page }) => {
  await bootNotesPanel(app, 'Hi');
  const panel = page.locator('.plugin-panel .notes');
  await expect(panel).toHaveText('Hi from the notes panel');
  await panel.click();
  await menuItem(page, 'Throw').click();
  await expect(page.locator('.panel-note').getByText('acme/notepad threw in code of its own the app did not call: notepad threw from a menu')).toBeVisible();
  await panel.click();
  await menuItem(page, 'Throw').click();
  await expect(page.locator('.panel-note').getByText(/acme\/notepad threw again in code of its own the app did not call/)).toBeVisible();
  await expect(panel).toHaveCount(0);
});

test('a throw from a plugin is named under the window, and a second from the same place switches it off for the run', async ({ app, page }) => {
  await bootNotepad(app, page);
  await pressPath(app, page, broken);
  await expect(page.locator('.panel-note').getByText(`acme/notepad threw in opening a file: notepad could not open ${broken}`)).toBeVisible();
  expect((await app.calls('log')).filter(([level, area]) => level === 'warn' && area === 'plugin')).toHaveLength(1);
  await page.keyboard.press('Escape');
  await pressPath(app, page, broken);
  await expect(page.locator('.panel-note').getByText('acme/notepad threw again in opening a file')).toBeVisible();
  await pressPath(app, page, notes);
  await expect(editor(page)).toBeVisible();
});

test('a start that leaves the plugins’ window code out, after the window stopped responding, names them under the window', async ({ app, page }) => {
  await app.boot({ pluginWindowsLeftOut: ['acme/notepad'] });
  await expect(page.locator('.panel-note').getByText("The plugins' window code is left out for this start, since the window stopped responding: acme/notepad. It comes back at the next start.")).toBeVisible();
});
