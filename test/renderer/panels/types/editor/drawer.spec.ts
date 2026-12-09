import type { Page } from '@playwright/test';
import type { Exchange } from '../../../../../src/shared/types';
import { PROJECT, session } from '../../../support/fixture';
import { expect, test } from '../../../support/harness';
import { goLive } from '../../../support/live';
import { tab } from '../../../support/window';
import { here } from '../../layout/layout';
import { bootDiff, editor, editorTabs, file, fileDiff, menuRows, rows, summary } from '../explorer/explorer';

// The Editor opens as a drawer over the terminal area, so the terminal keeps its width; it and the history take turns in the drawer.

const listed = summary({ files: [file('src/a.ts'), file('src/b.ts'), file('src/c.ts')] });
const files = Object.fromEntries(['a', 'b', 'c'].map((name) => [`src/${name}.ts`, fileDiff(`src/${name}.ts`, [{ old: 1, new: 1, rows: [`+${name} line`] }], [`${name} line`])]));

/** One request with a reply, so the history has something to open on. */
const asked: Exchange[] = [{ id: 'request-1', time: '2026-11-18T08:00:00.000Z', request: 'Show me the change', kind: 'typed', replaced: false, rewound: false, parts: [{ kind: 'text', id: 'reply-1', time: '2026-11-18T08:00:00.000Z', text: 'Here it is.' }] }];

const terminalWidth = async (page: Page): Promise<number> => (await page.locator('#terminals').boundingBox())!.width;

test('a file opens the Editor as a drawer over the terminal, which keeps its width, and a press on claude closes it', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files });
  await goLive(page, app, tab(page, here.title));
  const width = await terminalWidth(page);
  await rows(page).nth(0).click();
  await expect(page.locator('.drawer .editor-view')).toBeVisible();
  expect(await terminalWidth(page)).toBe(width);
  await page.locator('.drawer-scrim').click({ position: { x: 5, y: 5 } });
  await expect(editor(page)).toBeHidden();
});

test('the Editor and the history take turns in the drawer', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files, history: asked });
  await goLive(page, app, tab(page, here.title));
  await rows(page).nth(0).click();
  await expect(page.locator('.drawer .editor-view')).toBeVisible();
  await page.locator('.history-bar').click();
  await expect(page.locator('.history')).toBeVisible();
  await expect(editor(page)).toBeHidden();
  await rows(page).nth(1).click();
  await expect(page.locator('.drawer .editor-view')).toBeVisible();
  await expect(page.locator('.history')).toBeHidden();
});

test('a step to the next file made with the keys in the Editor leaves them there', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files });
  await goLive(page, app, tab(page, here.title));
  await rows(page).nth(0).click();
  await editor(page).locator('.diff-hunks').click();
  await page.keyboard.press('j');
  await expect(editorTabs(page)).toHaveText(['b.ts']);
  await page.keyboard.press('j');
  await expect(editorTabs(page)).toHaveText(['c.ts']);
});

test('a switch of session tabs closes the drawer', async ({ app, page }) => {
  const other = session({ id: '00000000-0000-4000-8000-0000000000e2', title: 'Second here', cwd: PROJECT, repoRoot: PROJECT });
  await bootDiff(app, { since: listed }, { files, also: other });
  await rows(page).nth(0).click();
  await expect(page.locator('.drawer .editor-view')).toBeVisible();
  await tab(page, other.title).click();
  await expect(editor(page)).toHaveCount(0);
});

test("a tab's menu holds Pin on a preview, Copy path, Move to the other side, Move to new window, Close other tabs, Close and Close all, and each does what it says", async ({ app, page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await bootDiff(app, { since: listed }, { files });
  await rows(page).nth(2).click();
  await rows(page).nth(0).dblclick();
  await rows(page).nth(1).click();
  await expect(editorTabs(page)).toHaveText(['a.ts', 'b.ts']);
  await editorTabs(page).nth(1).click({ button: 'right' });
  await expect(menuRows(page)).toHaveText(['Pin', 'Copy path', 'Move to the other side', 'Move to new window', 'Close other tabs', 'Close', 'Close all']);
  await menuRows(page).filter({ hasText: 'Pin' }).click();
  await expect(editorTabs(page).nth(1)).not.toHaveClass(/\bpreview\b/);

  await editorTabs(page).nth(1).click({ button: 'right' });
  await expect(menuRows(page)).toHaveText(['Copy path', 'Move to the other side', 'Move to new window', 'Close other tabs', 'Close', 'Close all']);
  await menuRows(page).filter({ hasText: 'Copy path' }).click();
  await expect(page.locator('#toast-message')).toHaveText('Path copied.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/src\/b\.ts$/);

  await editorTabs(page).nth(1).click({ button: 'right' });
  await menuRows(page).filter({ hasText: 'Close other tabs' }).click();
  await expect(editorTabs(page)).toHaveText(['b.ts']);
  await editorTabs(page).nth(0).click({ button: 'right' });
  await expect(menuRows(page)).toHaveText(['Copy path', 'Move to new window', 'Close']);
  await menuRows(page).filter({ hasText: /^Close$/ }).click();
  await expect(editor(page)).toHaveCount(0);
});

test('opening the drawer gives the file the keys, and Esc closes it, giving them back to claude', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files });
  await goLive(page, app, tab(page, here.title));
  await rows(page).nth(0).click();
  await expect(editor(page).locator('.diff-hunks')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(editor(page)).toBeHidden();
  await expect(page.locator('.term.active .xterm-helper-textarea')).toBeFocused();
});

test('the Editor taking the drawer from the history keeps the keys, where closing the history would give them to claude', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files, history: asked });
  await goLive(page, app, tab(page, here.title));
  await page.locator('.history-bar').click();
  await expect(page.locator('.history')).toBeVisible();
  await rows(page).nth(0).click();
  await expect(editor(page).locator('.diff-hunks')).toBeFocused();
});

test('the Editor taking the drawer from a history standing in for a cold tab closes it for good, so it does not come back on its own', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files, history: asked });
  await page.locator('#term-placeholder').getByRole('button', { name: 'Show history' }).click();
  await expect(page.locator('.history')).toHaveClass(/\bstandalone\b/);
  await rows(page).nth(0).click();
  await expect(page.locator('.drawer .editor-view')).toBeVisible();
  await expect(page.locator('.history')).not.toHaveClass(/\bstandalone\b/);
  await expect(page.locator('.history-note')).toBeHidden();
});

test('over a cold tab the Editor takes the whole pane, as its history does, with no scrim, since no claude runs beside it', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files });
  await rows(page).nth(0).click();
  await expect(page.locator('.drawer .editor-view')).toBeVisible();
  await expect(page.locator('.drawer')).toHaveClass(/\bwhole\b/);
  await expect(page.locator('.drawer-scrim')).not.toHaveClass(/\bshown\b/);
  expect((await page.locator('.drawer').boundingBox())!.width).toBe((await page.locator('.terminal-stage').boundingBox())!.width);
});

test('the Editor over a cold tab goes back to the drawer beside claude once the tab is live', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files });
  await rows(page).nth(0).click();
  await expect(page.locator('.drawer')).toHaveClass(/\bwhole\b/);
  await goLive(page, app, tab(page, here.title));
  await expect(page.locator('.drawer .editor-view')).toBeVisible();
  await expect(page.locator('.drawer')).not.toHaveClass(/\bwhole\b/);
  await expect(page.locator('.drawer-scrim')).toHaveClass(/\bshown\b/);
});

test("Close all in a tab's menu closes every file of the session tab, and the drawer with them", async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files });
  await rows(page).nth(0).dblclick();
  await rows(page).nth(1).click();
  await expect(editorTabs(page)).toHaveCount(2);
  await editorTabs(page).nth(0).click({ button: 'right' });
  await menuRows(page).filter({ hasText: 'Close all' }).click();
  await expect(editor(page)).toHaveCount(0);
});

test('Close all files in the head closes every file of the session tab, and the drawer with them', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files });
  await rows(page).nth(0).dblclick();
  await rows(page).nth(1).click();
  await expect(page.locator('.drawer .editor-view')).toBeVisible();
  await editor(page).getByRole('button', { name: 'Close all files' }).click();
  await expect(editorTabs(page)).toHaveCount(0);
  await expect(editor(page)).toHaveCount(0);
});
