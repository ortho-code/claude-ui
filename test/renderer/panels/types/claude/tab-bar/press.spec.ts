import type { Page } from '@playwright/test';
import { session } from '../../../../support/fixture';
import { arranged, expect, test, threadsPlugin } from '@ortho-code/claude-ui-plugin-kit/window/experimental';
import { tab, tabLabel } from '../../../../support/window';
import { bootEditor, editorTabs, fromList } from '../../../../../../bundled/plugins/claude-ui/editor/test/window/editor';
import { file, fileDiff, summary } from '@ortho-code/claude-ui-plugin-kit/window/experimental';

// A tab selects from its name alone, which underlines while the pointer is on it; its dot, its marks and the room around its menu and its button do nothing (decided 2026-12-02).
// Its middle press and its right press still reach the whole tab.
const one = session({ id: '00000000-0000-4000-8000-0000000000c1', title: 'One tab' });
const two = session({ id: '00000000-0000-4000-8000-0000000000c2', title: 'Two tab' });
const fixture = { sessions: [one, two], activeProject: null, openSessions: [one.id, two.id], history: { [one.id]: [], [two.id]: [] } };

/** Whether a tab's name is underlined, as it is drawn under the pointer. */
const underlined = (page: Page, title: string): Promise<boolean> => tabLabel(page, title).evaluate((el) => getComputedStyle(el).textDecorationLine.includes('underline'));

/** A point in the tab's padding after its button, which belongs to no part of it. */
async function pastItsButton(page: Page, title: string): Promise<{ x: number; y: number }> {
  const box = await tab(page, title).boundingBox();
  if (!box) throw new Error(`the tab ${title} has no box`);
  return { x: box.width - 2, y: box.height / 2 };
}

test("a press on a tab's name selects it", async ({ app, page }) => {
  await app.boot(fixture);
  await tabLabel(page, two.title).click();
  await expect(tab(page, two.title)).toHaveClass(/\bactive\b/);
});

test('a press on the room past a tab’s button selects nothing', async ({ app, page }) => {
  await app.boot(fixture);
  await tab(page, two.title).click({ position: await pastItsButton(page, two.title) });
  await expect(tab(page, two.title)).not.toHaveClass(/\bactive\b/);
  expect(await app.calls('startTerminal')).toEqual([]);
  // Its name still selects it, so nothing else held the press back.
  await tabLabel(page, two.title).click();
  await expect(tab(page, two.title)).toHaveClass(/\bactive\b/);
});

test("a press on a mark on a tab that only informs, such as the hub of sessions nested under it, selects nothing", async ({ app, page }) => {
  await app.boot({ plugins: [await threadsPlugin()], ...fixture, ...arranged({ heads: [two.id] }) });
  await tab(page, two.title).locator('.tab-parent').click();
  await expect(tab(page, two.title)).not.toHaveClass(/\bactive\b/);
  expect(await app.calls('startTerminal')).toEqual([]);
});

test("a tab's name underlines while the pointer is on it, and not past its button", async ({ app, page }) => {
  await app.boot(fixture);
  await tabLabel(page, two.title).hover();
  await expect.poll(() => underlined(page, two.title)).toBe(true);
  await tab(page, two.title).hover({ position: await pastItsButton(page, two.title) });
  await expect.poll(() => underlined(page, two.title)).toBe(false);
});

test("a press on a tab's dot with nothing to mark selects nothing, as on a tab whose dot has something to mark", async ({ app, page }) => {
  await app.boot(fixture);
  expect(await app.emit('onSessionStatus', two.id, 'busy', '', 'UserPromptSubmit')).toBeGreaterThan(0);
  const dot = tab(page, two.title).locator('.nudge');
  await expect(dot).not.toHaveClass(/\bclickable\b/);
  // Forced, since a spinning dot never holds still for the wait Playwright makes before a click.
  await dot.click({ force: true });
  await expect(tab(page, two.title)).not.toHaveClass(/\bactive\b/);
  expect(await app.calls('startTerminal')).toEqual([]);
});

test("a tab's name does not underline while the pointer is on a dot a press marks read, since that press does not select", async ({ app, page }) => {
  await app.boot(fixture);
  expect(await app.emit('onSessionStatus', two.id, 'waiting', '', 'Notification')).toBeGreaterThan(0);
  const dot = tab(page, two.title).locator('.nudge');
  await expect(dot).toHaveClass(/\bclickable\b/);
  await tabLabel(page, two.title).hover();
  await expect.poll(() => underlined(page, two.title)).toBe(true);
  await dot.hover();
  await expect.poll(() => underlined(page, two.title)).toBe(false);
});

test("a middle press past a tab's button still presses its button", async ({ app, page }) => {
  await app.boot(fixture);
  await tab(page, two.title).click({ button: 'middle', position: await pastItsButton(page, two.title) });
  await expect(tab(page, two.title)).toHaveCount(0);
});

// The Editor's tabs are the same tab (tab.ts), drawn by the panel tabs (panels/tabs.ts).
test("a press past an Editor tab's button selects nothing, and one on its name selects it", async ({ app, page }) => {
  const names = ['a', 'b'];
  const files = Object.fromEntries(names.map((name) => [`src/${name}.ts`, fileDiff(`src/${name}.ts`, [{ old: 1, new: 1, rows: [`+${name} line`] }], [`${name} line`])]));
  await bootEditor(app, { since: summary({ files: names.map((name) => file(`src/${name}.ts`)) }) }, { files });
  await fromList(app, 0).keep();
  await fromList(app, 1).keep();
  const b = editorTabs(page).filter({ hasText: 'b.ts' });
  const a = editorTabs(page).filter({ hasText: 'a.ts' });
  await expect(b).toHaveClass(/\bactive\b/);
  const box = await a.boundingBox();
  if (!box) throw new Error('the tab a.ts has no box');
  await a.click({ position: { x: box.width - 2, y: box.height / 2 } });
  await expect(b).toHaveClass(/\bactive\b/);
  await a.locator('.tab-label').click();
  await expect(a).toHaveClass(/\bactive\b/);
});

test("a double click past an Editor tab's button keeps nothing, and one on its name keeps its preview", async ({ app, page }) => {
  const files = { 'src/a.ts': fileDiff('src/a.ts', [{ old: 1, new: 1, rows: ['+a line'] }], ['a line']) };
  await bootEditor(app, { since: summary({ files: [file('src/a.ts')] }) }, { files });
  await fromList(app, 0).press();
  const a = editorTabs(page).filter({ hasText: 'a.ts' });
  await expect(a).toHaveClass(/\bpreview\b/);
  const box = await a.boundingBox();
  if (!box) throw new Error('the tab a.ts has no box');
  await a.dblclick({ position: { x: box.width - 2, y: box.height / 2 } });
  await expect(a).toHaveClass(/\bpreview\b/);
  await a.locator('.tab-label').dblclick();
  await expect(a).not.toHaveClass(/\bpreview\b/);
});
