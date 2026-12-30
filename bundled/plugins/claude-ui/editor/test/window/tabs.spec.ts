import { bootEditor, editor, editorTabs, fromList } from './editor';
import { expect, file, fileDiff, here, PROJECT, session, summary, tab, test } from '@ortho-code/claude-ui-plugin-kit/window/experimental';

// The Editor's tabs: a press opens a preview the next press takes the place of, a double click keeps one, each session tab has its own, and the drawer closes once the last does.

const listed = summary({ files: [file('src/a.ts'), file('src/b.ts'), file('src/c.ts')] });
const files = Object.fromEntries(['a', 'b', 'c'].map((name) => [`src/${name}.ts`, fileDiff(`src/${name}.ts`, [{ old: 1, new: 1, rows: [`+${name} line`] }], [`${name} line`])]));

test('a press opens a preview, in italics, which the next press takes the place of', async ({ app, page }) => {
  await bootEditor(app, { since: listed }, { files });
  await fromList(app, 0).press();
  await expect(editorTabs(page)).toHaveText(['a.ts']);
  await expect(editorTabs(page).first()).toHaveClass(/\bpreview\b/);
  expect(await editorTabs(page).first().locator('.tab-label').evaluate((el) => getComputedStyle(el).fontStyle)).toBe('italic');
  await fromList(app, 1).press();
  await expect(editorTabs(page)).toHaveText(['b.ts']);
});

test('a double click on a row, or on its tab, keeps the file, so the next press opens a tab of its own', async ({ app, page }) => {
  await bootEditor(app, { since: listed }, { files });
  // The Editor open first, so the double click is not held up by the layout making room for it.
  await fromList(app, 2).press();
  await expect(editorTabs(page)).toHaveText(['c.ts']);
  await fromList(app, 0).keep();
  await expect(editorTabs(page)).toHaveText(['a.ts']);
  await expect(editorTabs(page).first()).not.toHaveClass(/\bpreview\b/);
  await fromList(app, 1).press();
  await expect(editorTabs(page)).toHaveText(['a.ts', 'b.ts']);
  await editorTabs(page).nth(1).locator('.tab-label').dblclick();
  await expect(editorTabs(page).nth(1)).not.toHaveClass(/\bpreview\b/);
  await fromList(app, 2).press();
  await expect(editorTabs(page)).toHaveText(['a.ts', 'b.ts', 'c.ts']);
});

test('closing the last tab closes the drawer, and the next file opened opens it again', async ({ app, page }) => {
  await bootEditor(app, { since: listed }, { files });
  await fromList(app, 0).press();
  await editorTabs(page).first().locator('.tab-close').click();
  await expect(editor(page)).toBeHidden();
  await fromList(app, 1).press();
  await expect(editorTabs(page)).toHaveText(['b.ts']);
  await expect(page.locator('.drawer .editor-view')).toBeVisible();
});

test('each session tab has its own files in the Editor', async ({ app, page }) => {
  const other = session({ id: '00000000-0000-4000-8000-0000000000e1', title: 'Second here', cwd: PROJECT, repoRoot: PROJECT });
  await bootEditor(app, { since: listed }, { files, also: other });
  await fromList(app, 0).press();
  await expect(editorTabs(page)).toHaveText(['a.ts']);
  await tab(page, other.title).click();
  await expect(editor(page)).toBeHidden();
  await fromList(app, 1).press();
  await expect(editorTabs(page)).toHaveText(['b.ts']);
  await tab(page, here.title).click();
  await expect(editorTabs(page)).toHaveText(['a.ts']);
});

test("with its tabs on more than one line, the head's own buttons stay on the first line, as the terminal's tab bar keeps its own", async ({ app, page }) => {
  const names = ['form-filler-viewer.component', 'create-review-task-form', 'actor.store', 'workflow-processes-list.component', 'session-panel.renderer'];
  const long = summary({ files: names.map((name) => file(`src/${name}.ts`)) });
  const longFiles = Object.fromEntries(names.map((name) => [`src/${name}.ts`, fileDiff(`src/${name}.ts`, [{ old: 1, new: 1, rows: [`+${name}`] }], [name])]));
  await bootEditor(app, { since: long }, { files: longFiles });
  for (let n = 0; n < names.length; n++) await fromList(app, n).keep();
  await expect(editorTabs(page)).toHaveCount(names.length);
  const first = (await editorTabs(page).first().boundingBox())!;
  const last = (await editorTabs(page).last().boundingBox())!;
  expect(last.y).toBeGreaterThan(first.y + first.height / 2);
  for (const name of ['Full screen', 'Close all files']) {
    const button = (await editor(page).getByRole('button', { name }).boundingBox())!;
    expect(Math.abs(button.y + button.height / 2 - (first.y + first.height / 2))).toBeLessThanOrEqual(1);
  }
});
