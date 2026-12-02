import type { Locator, Page } from '@playwright/test';
import { defaultUi } from '../../../../../src/shared/config/defaults';
import type { CheckoutFileRef, StepFile } from '../../../../../src/shared/editor/refs';
import type { DetachedFile } from '../../../../../src/shared/types';
import { allowClipboard, clipboardText } from '../../../support/clipboard';
import { PROJECT } from '../../../support/fixture';
import { expect, test } from '../../../support/harness';
import { bootDiff, diffToggle, editor, editorTabs, file, fileDiff, menuRows, rows, summary } from '../explorer/explorer';

// A file in a window of its own: Move to new window in a tab's menu hands the file to main and takes it out of the Editor; the file's window draws it with the Editor's file view, steps on through its opener's order, keeps its own picks, and puts the file back in the main window's Editor, kept and in sight.

const names = ['a', 'b'];
const listed = summary({ files: names.map((name) => file(`src/${name}.ts`)) });
const files = Object.fromEntries(names.map((name) => [`src/${name}.ts`, fileDiff(`src/${name}.ts`, [{ old: 1, new: 1, rows: [`+${name} line`] }], [`${name} line`])]));

const steps: StepFile[] = names.map((name) => ({ root: PROJECT, question: 'since', against: 'aaaaaaa', file: file(`src/${name}.ts`) }));
/** The file `name` as the Explorer opens it: compared as its read says, stepping through the files it lists. */
const refOf = (name: string): CheckoutFileRef => ({ kind: 'checkout', root: PROJECT, file: file(`src/${name}.ts`), diff: { question: 'since', against: 'aaaaaaa' }, files: steps });
const detached = (name: string): DetachedFile => ({ ref: refOf(name), picks: { ...defaultUi().editor, view: 'unified' } });

/** The file's own window, its one view. */
const fileWindow = (page: Page): Locator => page.locator('.editor-detached');

test('Move to new window hands the file to main with how the Editor draws a diff, and takes its tab out of the Editor', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files, editor: { docked: true, changesOnly: true } });
  await rows(page).nth(0).dblclick();
  await rows(page).nth(1).dblclick();
  await expect(editorTabs(page)).toHaveText(['a.ts', 'b.ts']);
  expect(await app.calls('detachEditorFile')).toEqual([]);
  await editorTabs(page).filter({ hasText: 'a.ts' }).click({ button: 'right' });
  await menuRows(page).filter({ hasText: 'Move to new window' }).click();
  expect(await app.calls('detachEditorFile')).toEqual([[{ ref: expect.objectContaining({ kind: 'checkout', root: PROJECT, file: expect.objectContaining({ path: 'src/a.ts' }) }), picks: expect.objectContaining({ changesOnly: true }) }]]);
  await expect(editorTabs(page)).toHaveText(['b.ts']);
});

test("a file put back from its own window opens in the drawer as a kept tab of the session tab on show", async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files });
  await expect(editor(page)).toBeHidden();
  expect(await app.emit('onEditorFileReturned', refOf('b'))).toBe(1);
  await expect(page.locator('.drawer .editor-view')).toBeVisible();
  await expect(editorTabs(page)).toHaveText(['b.ts']);
  await expect(editorTabs(page).first()).not.toHaveClass(/\bpreview\b/);
});

test("a file's own window shows the file it was opened with, and Back to the main window hands it back", async ({ app, page }) => {
  await app.bootFileWindow(detached('a'), { fileDiffs: { [PROJECT]: files } });
  await expect(fileWindow(page).locator('.panel-tabs .tab')).toHaveText(['a.ts']);
  await expect(fileWindow(page).locator('.diff-hunks .diff-line.add')).toContainText(['a line']);
  expect(await app.calls('returnEditorFile')).toEqual([]);
  await fileWindow(page).getByRole('button', { name: 'Back to the main window' }).click();
  expect(await app.calls('returnEditorFile')).toEqual([[refOf('a')]]);
});

test("Copy path in a file's own window copies the path and says so", async ({ app, page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await app.bootFileWindow(detached('a'), { fileDiffs: { [PROJECT]: files } });
  await fileWindow(page).locator('.panel-tabs .tab').click({ button: 'right' });
  await expect(menuRows(page)).toHaveText(['Copy path', 'Back to the main window', 'Close']);
  await menuRows(page).filter({ hasText: 'Copy path' }).click();
  await expect(page.locator('#toast-message')).toHaveText('Path copied.');
  await expect(page.locator('#toast-message')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${PROJECT}/src/a.ts`);
});

// Under WSL a path's menu offers its Windows form after Copy path, as main turns it, and says so where main cannot turn it rather than copying the Linux path.
test("under WSL, Copy Windows path in a file's own window copies the path as main turns it", async ({ app, page }) => {
  await allowClipboard(page);
  const windows = '\\\\wsl.localhost\\Ubuntu\\work\\demo\\src\\a.ts';
  await app.bootFileWindow(detached('a'), { fileDiffs: { [PROJECT]: files }, wsl: true, windowsPaths: { [`${PROJECT}/src/a.ts`]: windows } });
  await fileWindow(page).locator('.panel-tabs .tab').click({ button: 'right' });
  await expect(menuRows(page)).toHaveText(['Copy path', 'Copy Windows path', 'Back to the main window', 'Close']);
  await menuRows(page).filter({ hasText: 'Copy Windows path' }).click();
  await expect(page.locator('#toast-message')).toHaveText('Windows path copied.');
  expect(await clipboardText(page)).toBe(windows);
});

test("under WSL, Copy Windows path of a path main cannot turn says so and copies nothing", async ({ app, page }) => {
  await allowClipboard(page);
  await app.bootFileWindow(detached('a'), { fileDiffs: { [PROJECT]: files }, wsl: true });
  await page.evaluate(() => navigator.clipboard.writeText('before'));
  await fileWindow(page).locator('.panel-tabs .tab').click({ button: 'right' });
  await menuRows(page).filter({ hasText: 'Copy Windows path' }).click();
  await expect(page.locator('#toast-message')).toHaveText("Couldn't turn this path into a Windows path.");
  expect(await clipboardText(page)).toBe('before');
});

test("under WSL, an Editor tab's menu offers Copy Windows path after Copy path", async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files, editor: { docked: true }, wsl: true });
  await rows(page).nth(0).dblclick();
  await editorTabs(page).filter({ hasText: 'a.ts' }).click({ button: 'right' });
  await expect(menuRows(page).filter({ hasText: /^Copy/ })).toHaveText(['Copy path', 'Copy Windows path']);
});

test("a step in a file's own window shows the next file of its opener's order there, and tells main", async ({ app, page }) => {
  await app.bootFileWindow(detached('a'), { fileDiffs: { [PROJECT]: files } });
  await expect(fileWindow(page).locator('.diff-hunks .diff-line.add')).toContainText(['a line']);
  await fileWindow(page).locator('.diff-hunks').press('j');
  await expect(fileWindow(page).locator('.panel-tabs .tab')).toHaveText(['b.ts']);
  await expect(fileWindow(page).locator('.diff-hunks .diff-line.add')).toContainText(['b line']);
  expect(await app.calls('showDetached')).toEqual([[expect.objectContaining({ file: expect.objectContaining({ path: 'src/b.ts' }) })]]);
  await fileWindow(page).getByRole('button', { name: 'Back to the main window' }).click();
  expect(await app.calls('returnEditorFile')).toEqual([[expect.objectContaining({ file: expect.objectContaining({ path: 'src/b.ts' }) })]]);
});

test("a file's own window keeps its picks to itself: a switch changes how it draws, and nothing is kept for the main window", async ({ app, page }) => {
  await app.bootFileWindow(detached('a'), { fileDiffs: { [PROJECT]: files } });
  await expect(diffToggle(page, 'Changes only')).toHaveAttribute('aria-pressed', 'false');
  await diffToggle(page, 'Changes only').click();
  await expect(diffToggle(page, 'Changes only')).toHaveAttribute('aria-pressed', 'true');
  expect(await app.calls('setUiState')).toEqual([]);
});
