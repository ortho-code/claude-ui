import type { Locator, Page } from '@playwright/test';
import { defaultUi } from '../../../../../src/shared/config/defaults';
import { keyOf, type CheckoutFileRef, type StepFile } from '../../../../../src/shared/editor/refs';
import type { DetachedFile, Exchange } from '../../../../../src/shared/types';
import { allowClipboard, clipboardText } from '../../../support/clipboard';
import { HOME, PROJECT } from '../../../support/fixture';
import { expect, test } from '../../../support/harness';
import { goLive } from '../../../support/live';
import { tab } from '../../../support/window';
import { here } from '../../layout/layout';
import { bootDiff, diffToggle, editor, editorTabs, file, fileDiff, menuRows, rows, summary } from '../explorer/explorer';

// An Editor window of its own: Move to new window in a tab's menu hands the file to main and takes it out of the Editor; the window holds files in tabs, drawn with the Editor's file view, steps on through a file's opener's order, keeps its own picks, tells main what it holds, and puts a file back in the main window's Editor, kept and in sight; the main window sends a file to a window that holds it, and to the one last focused while its own Editor is out of sight.

const names = ['a', 'b'];
const listed = summary({ files: names.map((name) => file(`src/${name}.ts`)) });
const files = Object.fromEntries(names.map((name) => [`src/${name}.ts`, fileDiff(`src/${name}.ts`, [{ old: 1, new: 1, rows: [`+${name} line`] }], [`${name} line`])]));

const steps: StepFile[] = names.map((name) => ({ root: PROJECT, question: 'since', against: 'aaaaaaa', file: file(`src/${name}.ts`) }));
/** The file `name` as the Explorer opens it: compared as its read says, stepping through the files it lists. */
const refOf = (name: string): CheckoutFileRef => ({ kind: 'checkout', root: PROJECT, file: file(`src/${name}.ts`), diff: { question: 'since', against: 'aaaaaaa' }, files: steps });
const detached = (name: string): DetachedFile => ({ ref: refOf(name), picks: { ...defaultUi().editor, view: 'unified' }, session: null });

/** The Editor window, its one view. */
const fileWindow = (page: Page): Locator => page.locator('.editor-detached');

test('Move to new window hands the file to main with how the Editor draws a diff, and takes its tab out of the Editor', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files, editor: { docked: true, changesOnly: true } });
  await rows(page).nth(0).dblclick();
  await rows(page).nth(1).dblclick();
  await expect(editorTabs(page)).toHaveText(['a.ts', 'b.ts']);
  expect(await app.calls('toEditorWindow')).toEqual([]);
  await editorTabs(page).filter({ hasText: 'a.ts' }).click({ button: 'right' });
  await menuRows(page).filter({ hasText: 'Move to new window' }).click();
  expect(await app.calls('toEditorWindow')).toEqual([[{ file: { ref: expect.objectContaining({ kind: 'checkout', root: PROJECT, file: expect.objectContaining({ path: 'src/a.ts' }) }), picks: expect.objectContaining({ changesOnly: true }), session: null }, keep: true, spot: null, into: 'new' }]]);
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

test("an Editor window shows the file it was opened with, and Back to the main window hands it back", async ({ app, page }) => {
  await app.bootFileWindow(detached('a'), { fileDiffs: { [PROJECT]: files } });
  await expect(fileWindow(page).locator('.panel-tabs .tab')).toHaveText(['a.ts']);
  await expect(fileWindow(page).locator('.diff-hunks .diff-line.add')).toContainText(['a line']);
  expect(await app.calls('returnEditorFile')).toEqual([]);
  await fileWindow(page).getByRole('button', { name: 'Back to the main window' }).click();
  expect(await app.calls('returnEditorFile')).toEqual([[refOf('a')]]);
});

test("Copy path in an Editor window copies the path and says so", async ({ app, page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await app.bootFileWindow(detached('a'), { fileDiffs: { [PROJECT]: files } });
  await fileWindow(page).locator('.panel-tabs .tab').click({ button: 'right' });
  await expect(menuRows(page)).toHaveText(['Copy path', 'Move to new window', 'Back to the main window', 'Close']);
  await menuRows(page).filter({ hasText: 'Copy path' }).click();
  await expect(page.locator('#toast-message')).toHaveText('Path copied.');
  await expect(page.locator('#toast-message')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${PROJECT}/src/a.ts`);
});

// Under WSL a path's menu offers its Windows form after Copy path, as main turns it, and says so where main cannot turn it rather than copying the Linux path.
test("under WSL, Copy Windows path in an Editor window copies the path as main turns it", async ({ app, page }) => {
  await allowClipboard(page);
  const windows = '\\\\wsl.localhost\\Ubuntu\\work\\demo\\src\\a.ts';
  await app.bootFileWindow(detached('a'), { fileDiffs: { [PROJECT]: files }, wsl: true, windowsPaths: { [`${PROJECT}/src/a.ts`]: windows } });
  await fileWindow(page).locator('.panel-tabs .tab').click({ button: 'right' });
  await expect(menuRows(page)).toHaveText(['Copy path', 'Copy Windows path', 'Move to new window', 'Back to the main window', 'Close']);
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

test("a step in an Editor window shows the next file of its opener's order there, and tells main", async ({ app, page }) => {
  await app.bootFileWindow(detached('a'), { fileDiffs: { [PROJECT]: files } });
  await expect(fileWindow(page).locator('.diff-hunks .diff-line.add')).toContainText(['a line']);
  await fileWindow(page).locator('.diff-hunks').press('j');
  await expect(fileWindow(page).locator('.panel-tabs .tab')).toHaveText(['b.ts']);
  await expect(fileWindow(page).locator('.diff-hunks .diff-line.add')).toContainText(['b line']);
  expect((await app.calls('detachedTabs')).at(-1)).toEqual([[expect.objectContaining({ file: expect.objectContaining({ path: 'src/b.ts' }) })], expect.objectContaining({ file: expect.objectContaining({ path: 'src/b.ts' }) })]);
  await fileWindow(page).getByRole('button', { name: 'Back to the main window' }).click();
  expect(await app.calls('returnEditorFile')).toEqual([[expect.objectContaining({ file: expect.objectContaining({ path: 'src/b.ts' }) })]]);
});

test("an Editor window keeps its picks to itself: a switch changes how it draws, and nothing is kept for the main window", async ({ app, page }) => {
  await app.bootFileWindow(detached('a'), { fileDiffs: { [PROJECT]: files } });
  await expect(diffToggle(page, 'Changes only')).toHaveAttribute('aria-pressed', 'false');
  await diffToggle(page, 'Changes only').click();
  await expect(diffToggle(page, 'Changes only')).toHaveAttribute('aria-pressed', 'true');
  expect(await app.calls('setUiState')).toEqual([]);
});

/** Have main find `under` beneath the pointer from now on, as a dragged tab is let go of outside the page. */
const underPointer = (page: Page, under: number | 'main' | null): Promise<void> =>
  page.evaluate((value) => {
    window.__claudeUiFixture.underPointer = value;
  }, under);

/** Drag `tab` by its label out of the page, past the window's left edge, and let go there, as over another window. */
async function dragOutOfPage(page: Page, tab: Locator): Promise<void> {
  const from = (await tab.locator('.tab-label').boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y + from.height / 2, { steps: 6 });
  await page.mouse.move(-30, from.y + from.height / 2, { steps: 12 });
  await page.mouse.up();
}

/** The tabs of the Editor window. */
const windowTabs = (page: Page): Locator => fileWindow(page).locator('.panel-tabs .tab');
/** The paths of the files the Editor window last told main it holds, and the one on show. */
const toldTabs = async (app: { calls: (name: 'detachedTabs') => Promise<unknown[][]> }): Promise<[string[], string | null] | undefined> => {
  const last = (await app.calls('detachedTabs')).at(-1) as [CheckoutFileRef[], CheckoutFileRef | null] | undefined;
  return last && [last[0].map((ref) => ref.file.path), last[1]?.file.path ?? null];
};

test('a file sent to an Editor window opens there as a preview the next one takes the place of, beside the kept file it was made for', async ({ app, page }) => {
  await app.bootFileWindow(detached('a'), { fileDiffs: { [PROJECT]: files } });
  await expect(windowTabs(page)).toHaveText(['a.ts']);
  expect(await app.emit('onEditorWindowOpen', detached('b'), false, null)).toBe(1);
  await expect(windowTabs(page)).toHaveText(['a.ts', 'b.ts']);
  await expect(windowTabs(page).nth(0)).not.toHaveClass(/\bpreview\b/);
  await expect(windowTabs(page).nth(1)).toHaveClass(/\bpreview\b/);
  await expect(fileWindow(page).locator('.diff-hunks .diff-line.add')).toContainText(['b line']);
  expect(await toldTabs(app)).toEqual([['src/a.ts', 'src/b.ts'], 'src/b.ts']);
});

test("a tab in an Editor window names in its tooltip the session a file outside git belongs to, and a checkout's file names none", async ({ app, page }) => {
  const notes = `${PROJECT}/notes.md`;
  await app.bootFileWindow(detached('a'), { fileDiffs: { [PROJECT]: files } });
  await app.emit('onEditorWindowOpen', { ref: { kind: 'session', session: 'session-1', path: notes }, picks: detached('a').picks, session: 'Fix the login' }, true, null);
  await expect(windowTabs(page)).toHaveText(['a.ts', 'notes.md']);
  await windowTabs(page).filter({ hasText: 'notes.md' }).locator('.tab-label').hover();
  await expect(page.locator('#tooltip')).toContainText(`${notes}\nSession: Fix the login`);
  await windowTabs(page).filter({ hasText: 'a.ts' }).locator('.tab-label').hover();
  await expect(page.locator('#tooltip')).toHaveText(`${PROJECT}/src/a.ts`);
});

test('Back to the main window on one of two tabs hands that file back and keeps the window with the other', async ({ app, page }) => {
  await app.bootFileWindow(detached('a'), { fileDiffs: { [PROJECT]: files } });
  await app.emit('onEditorWindowOpen', detached('b'), true, null);
  await expect(windowTabs(page)).toHaveText(['a.ts', 'b.ts']);
  await windowTabs(page).filter({ hasText: 'a.ts' }).click({ button: 'right' });
  await menuRows(page).filter({ hasText: 'Back to the main window' }).click();
  expect(await app.calls('returnEditorFile')).toEqual([[refOf('a')]]);
  await expect(windowTabs(page)).toHaveText(['b.ts']);
  expect(await toldTabs(app)).toEqual([['src/b.ts'], 'src/b.ts']);
});

test("an Editor window whose last tab closes tells main it holds nothing", async ({ app, page }) => {
  await app.bootFileWindow(detached('a'), { fileDiffs: { [PROJECT]: files } });
  await expect(windowTabs(page)).toHaveText(['a.ts']);
  await windowTabs(page).click({ button: 'right' });
  await menuRows(page).filter({ hasText: /^Close$/ }).click();
  expect(await toldTabs(app)).toEqual([[], null]);
});

test("an Editor window's tab menu offers every other Editor window, and a move there takes the tab out", async ({ app, page }) => {
  await app.bootFileWindow(detached('a'), { fileDiffs: { [PROJECT]: files } });
  await app.emit('onEditorWindowOpen', detached('b'), true, null);
  expect(await app.emit('onEditorWindows', [{ id: 7, name: 'c.ts', keys: [] }])).toBe(1);
  await windowTabs(page).filter({ hasText: 'a.ts' }).click({ button: 'right' });
  await expect(menuRows(page)).toHaveText(['Copy path', 'Move to new window', 'Move to the window showing c.ts', 'Back to the main window', 'Close other tabs', 'Close', 'Close all']);
  await menuRows(page).filter({ hasText: 'Move to the window showing c.ts' }).click();
  expect(await app.calls('toEditorWindow')).toEqual([[{ file: detached('a'), keep: true, spot: null, into: 7 }]]);
  await expect(windowTabs(page)).toHaveText(['b.ts']);
});

test('with the Editor out of sight and an Editor window open, a press in the Explorer sends the file to the window last focused', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files });
  await app.emit('onEditorWindows', [{ id: 3, name: 'x.ts', keys: [] }]);
  await rows(page).nth(0).click();
  await expect.poll(() => app.calls('toEditorWindow')).toEqual([[{ file: expect.objectContaining({ ref: expect.objectContaining({ file: expect.objectContaining({ path: 'src/a.ts' }) }) }), keep: false, spot: null, into: 'last' }]]);
  await expect(editor(page)).toBeHidden();
  await expect(page.locator('.drawer .editor-view')).toBeHidden();
});

test('with the Editor out of sight, a file it holds for the session tab on show opens in the drawer, not in an Editor window', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files });
  await goLive(page, app, tab(page, here.title));
  await rows(page).nth(0).click();
  await expect(editor(page).locator('.diff-hunks')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(editor(page)).toBeHidden();
  await app.emit('onEditorWindows', [{ id: 3, name: 'x.ts', keys: [] }]);
  await rows(page).nth(0).click();
  await expect(editor(page)).toBeVisible();
  await expect(editorTabs(page)).toHaveText(['a.ts']);
  expect(await app.calls('toEditorWindow')).toEqual([]);
});

test('a file outside git sent to an Editor window carries the name of its session, and a checkout file none', async ({ app, page }) => {
  const notes = `${HOME}/notes/plan.md`;
  const history: Exchange[] = [{ id: 'request-1', time: '2026-11-23T08:00:00.000Z', request: 'Write the plan', kind: 'typed', replaced: false, rewound: false, parts: [{ kind: 'tool', name: 'Write', detail: notes, file: notes }] }];
  await bootDiff(app, { since: listed }, { files, history });
  await goLive(page, app, tab(page, here.title));
  await app.emit('onEditorWindows', [{ id: 3, name: 'x.ts', keys: [] }]);
  await page.locator('.history-bar').click();
  await page.locator('.exchange-tool-file').click();
  await rows(page).nth(0).click();
  await expect.poll(() => app.calls('toEditorWindow')).toEqual([
    [expect.objectContaining({ file: expect.objectContaining({ ref: expect.objectContaining({ kind: 'session', path: notes }), session: here.title }) })],
    [expect.objectContaining({ file: expect.objectContaining({ ref: expect.objectContaining({ kind: 'checkout' }), session: null }) })],
  ]);
});

test('a file an Editor window holds opens in that window, also with the Editor docked', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files, editor: { docked: true } });
  await app.emit('onEditorWindows', [{ id: 3, name: 'a.ts', keys: [keyOf(refOf('a'))] }]);
  await rows(page).nth(0).click();
  await expect.poll(() => app.calls('toEditorWindow')).toEqual([[expect.objectContaining({ keep: false, into: 3 })]]);
  await rows(page).nth(1).click();
  await expect(editorTabs(page)).toHaveText(['b.ts']);
  expect(await app.calls('toEditorWindow')).toHaveLength(1);
});

test('with the drawer open, a press opens the file in the drawer, an Editor window open or not', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files });
  await rows(page).nth(0).dblclick();
  await expect(page.locator('.drawer .editor-view')).toBeVisible();
  await app.emit('onEditorWindows', [{ id: 3, name: 'x.ts', keys: [] }]);
  await rows(page).nth(1).click();
  await expect(editorTabs(page)).toHaveText(['a.ts', 'b.ts']);
  expect(await app.calls('toEditorWindow')).toEqual([]);
});

test('a file put back opens in the drawer, never in another Editor window, while one is open', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files });
  await app.emit('onEditorWindows', [{ id: 3, name: 'x.ts', keys: [] }]);
  await app.emit('onEditorFileReturned', refOf('b'));
  await expect(page.locator('.drawer .editor-view')).toBeVisible();
  await expect(editorTabs(page)).toHaveText(['b.ts']);
  expect(await app.calls('toEditorWindow')).toEqual([]);
});

test('an Editor tab dragged out of the window and let go of over an Editor window moves there', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files, editor: { docked: true } });
  await underPointer(page, 4);
  await rows(page).nth(0).dblclick();
  await rows(page).nth(1).dblclick();
  await dragOutOfPage(page, editorTabs(page).filter({ hasText: 'a.ts' }));
  await expect.poll(() => app.calls('toEditorWindow')).toEqual([[expect.objectContaining({ file: expect.objectContaining({ ref: expect.objectContaining({ file: expect.objectContaining({ path: 'src/a.ts' }) }) }), keep: true, into: 4 })]]);
  await expect(editorTabs(page)).toHaveText(['b.ts']);
});

test('an Editor tab let go of outside the window over no Editor window stays where it was', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files, editor: { docked: true } });
  await underPointer(page, 'main');
  await rows(page).nth(0).dblclick();
  await rows(page).nth(1).dblclick();
  // Carried past b.ts first, so the library has moved it along the row before the pointer leaves the window.
  const from = (await editorTabs(page).filter({ hasText: 'a.ts' }).locator('.tab-label').boundingBox())!;
  const past = (await editorTabs(page).filter({ hasText: 'b.ts' }).boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(past.x + past.width - 4, past.y + past.height / 2, { steps: 12 });
  // The library's floating copy of the dragged tab is a tab too, and stays out of the row's order.
  await expect(editorTabs(page).and(page.locator(':not(.sortable-fallback)'))).toHaveText(['b.ts', 'a.ts']);
  await page.mouse.move(-30, past.y + past.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect.poll(() => app.calls('windowAt')).toHaveLength(1);
  await expect(editorTabs(page)).toHaveText(['a.ts', 'b.ts']);
  expect(await app.calls('toEditorWindow')).toEqual([]);
});

test('a tab of an Editor window let go of over the main window goes back to it, and over another Editor window moves there', async ({ app, page }) => {
  await app.bootFileWindow(detached('a'), { fileDiffs: { [PROJECT]: files }, underPointer: 'main' });
  await app.emit('onEditorWindowOpen', detached('b'), true, null);
  await expect(windowTabs(page)).toHaveText(['a.ts', 'b.ts']);
  await dragOutOfPage(page, windowTabs(page).filter({ hasText: 'a.ts' }));
  await expect.poll(() => app.calls('returnEditorFile')).toEqual([[refOf('a')]]);
  await expect(windowTabs(page)).toHaveText(['b.ts']);
  await underPointer(page, 9);
  await app.emit('onEditorWindowOpen', detached('a'), true, null);
  await dragOutOfPage(page, windowTabs(page).filter({ hasText: 'b.ts' }));
  await expect.poll(() => app.calls('toEditorWindow')).toEqual([[{ file: detached('b'), keep: true, spot: null, into: 9 }]]);
  await expect(windowTabs(page)).toHaveText(['a.ts']);
});

test("an Editor tab's menu offers each Editor window, and a move there takes the tab out of the Editor", async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files, editor: { docked: true } });
  await rows(page).nth(0).dblclick();
  await rows(page).nth(1).dblclick();
  await app.emit('onEditorWindows', [{ id: 5, name: 'c.ts', keys: [] }]);
  await editorTabs(page).filter({ hasText: 'a.ts' }).click({ button: 'right' });
  await menuRows(page).filter({ hasText: 'Move to the window showing c.ts' }).click();
  expect(await app.calls('toEditorWindow')).toEqual([[expect.objectContaining({ keep: true, spot: null, into: 5 })]]);
  await expect(editorTabs(page)).toHaveText(['b.ts']);
});
