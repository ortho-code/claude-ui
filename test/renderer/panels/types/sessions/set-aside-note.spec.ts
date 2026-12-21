import * as path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { readPlugin, type PluginRead } from '../../../../../packages/plugin-kit/src/testing';
import { expect, row, session, test, toastButton, type PluginApp, type PluginBoot } from '../../../../../packages/plugin-kit/src/window';

// Set aside… holds the session's note as where it stands while the notes plugin the app ships is in force, and writes it through that plugin (decision 0381); several sessions leave their notes as they are (decided 2026-11-05).
const NOTES = 'claude-ui/notes';
const one = session({ id: '00000000-0000-4000-8000-0000000000f1', title: 'Set aside' });
const two = session({ id: '00000000-0000-4000-8000-0000000000f2', title: 'Other session' });
let notes: PluginRead;
test.beforeAll(async () => {
  notes = await readPlugin(path.resolve(__dirname, '../../../../../bundled/plugins', NOTES));
});
const setup = (kept: Record<string, string> = {}): PluginBoot => ({
  plugins: [notes],
  sessions: [one, two],
  openSessions: [one.id, two.id],
  history: { [one.id]: [], [two.id]: [] },
  sessionData: { [NOTES]: Object.fromEntries(Object.entries(kept).map(([id, text]) => [id, { text }])) },
});

const dialog = (page: Page): Locator => page.locator('#set-aside-overlay');
const choice = (page: Page, name: RegExp): Locator => page.locator('#set-aside-choices button', { hasText: name });
const ok = (page: Page): Locator => page.locator('#set-aside-ok');
const note = (page: Page): Locator => page.locator('#set-aside-note');
const keeps = async (app: PluginApp): Promise<unknown[][]> => (await app.calls('keepPluginSession')).filter(([plugin]) => plugin === NOTES);

async function openSetAside(page: Page, title: string): Promise<void> {
  await row(page, title).locator('.session-kebab').click();
  await page.locator('.kebab-menu:not(.submenu) button.menu-row', { hasText: /^Set aside…$/ }).click();
  await expect(dialog(page)).toBeVisible();
}

test("the dialog holds the session's note as where it stands, the caret at its end, and Set aside leaves an unchanged note unwritten", async ({ app, page }) => {
  await app.boot(setup({ [one.id]: 'waiting on review' }));
  await openSetAside(page, one.title);
  await expect(page.locator('#set-aside-where')).toHaveText('Where it stands');
  await expect(note(page)).toHaveValue('waiting on review');
  await expect(note(page)).toBeFocused();
  expect(await note(page).evaluate((el: HTMLTextAreaElement) => [el.selectionStart, el.selectionEnd])).toEqual([17, 17]);
  await expect(page.locator('#set-aside-notes-stay')).toBeHidden();
  await choice(page, /^Whenever$/).click();
  await ok(page).click();
  await expect(dialog(page)).toBeHidden();
  expect(await keeps(app)).toEqual([]);
  await expect(row(page, one.title).locator('.set-aside-mark')).toBeVisible();
});

test("a changed line is written as the note, the note's mark shows it, and the toast's Undo puts the note back", async ({ app, page }) => {
  await app.boot(setup({ [one.id]: 'as it was' }));
  await openSetAside(page, one.title);
  await note(page).fill('waiting for Anna');
  await choice(page, /^Whenever$/).click();
  await ok(page).click();
  await expect.poll(() => keeps(app)).toEqual([[NOTES, one.id, { text: 'waiting for Anna' }]]);
  await expect(row(page, one.title).locator('.claude-ui--notes--note-badge')).toHaveAttribute('data-tooltip', 'waiting for Anna');
  await toastButton(page, 'Undo').click();
  await expect.poll(() => keeps(app)).toEqual([
    [NOTES, one.id, { text: 'waiting for Anna' }],
    [NOTES, one.id, { text: 'as it was' }],
  ]);
  await expect(row(page, one.title).locator('.set-aside-mark')).toBeHidden();
});

test('Cancel and Esc change nothing, the line typed included', async ({ app, page }) => {
  await app.boot(setup());
  await openSetAside(page, one.title);
  await note(page).fill('never kept');
  await choice(page, /^Whenever$/).click();
  await page.locator('#set-aside-cancel').click();
  await expect(dialog(page)).toBeHidden();
  await openSetAside(page, one.title);
  await expect(note(page)).toHaveValue('');
  await choice(page, /^Whenever$/).click();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  expect(await app.calls('setAsideAnew')).toEqual([]);
  expect(await keeps(app)).toEqual([]);
});

test('Ctrl+Enter sets aside from the line, once a choice is made', async ({ app, page }) => {
  await app.boot(setup());
  await openSetAside(page, one.title);
  await page.keyboard.press('Control+Enter');
  await expect(dialog(page)).toBeVisible();
  await choice(page, /^Whenever$/).click();
  await note(page).focus();
  await page.keyboard.press('Control+Enter');
  await expect(dialog(page)).toBeHidden();
  expect((await app.calls('setAsideAnew')).map(([ids, due]) => [ids, due])).toEqual([[[one.id], null]]);
});

test('several ticked are asked without a line, the dialog saying their notes stay, and none is written', async ({ app, page }) => {
  await app.boot(setup({ [one.id]: 'one note', [two.id]: 'another' }));
  await row(page, one.title).locator('.session-kebab').click();
  await page.locator('.kebab-menu:not(.submenu) button.menu-row', { hasText: /^Select…$/ }).click();
  await row(page, two.title).click();
  await page.locator('#bulk-bar [data-act="set-aside"]').click();
  await expect(page.locator('#set-aside-title')).toHaveText('Set aside: 2 sessions');
  await expect(note(page)).toBeHidden();
  await expect(page.locator('#set-aside-notes-stay')).toHaveText('Their notes stay as they are.');
  await choice(page, /^Whenever$/).click();
  await ok(page).click();
  await expect(dialog(page)).toBeHidden();
  expect(await keeps(app)).toEqual([]);
});
