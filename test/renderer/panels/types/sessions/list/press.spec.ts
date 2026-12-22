import type { Locator, Page } from '@playwright/test';
import { startingOn, session } from '../../../../support/fixture';
import { CHILD_MARK, expect, test } from '../../../../support/harness';
import { row, tabs } from '../../../../support/window';

// A row opens its session from one part, its title and the lines under it, whose title underlines while the pointer is on that part; the rest of the row, a mark that only informs and the room around them do nothing (decided 2026-12-02).
const one = session({ id: '00000000-0000-4000-8000-0000000000a1', title: 'Pressed here' });
const fixture = { sessions: [one], history: { [one.id]: [] } };
// One under a parent, so its row wears the child's mark, which only informs.
const parent = session({ id: '00000000-0000-4000-8000-0000000000a3', title: 'Its parent' });
const asChild = { sessions: [one, parent], history: { [one.id]: [], [parent.id]: [] }, groupState: { groups: [], groupOf: {}, parents: [parent.id], parentOf: { [one.id]: parent.id } } };

const title = (page: Page): Locator => row(page, one.title).locator('.card-title');

/** Whether the title is underlined, as the part draws it under the pointer. */
const underlined = (page: Page): Promise<boolean> => title(page).evaluate((el) => getComputedStyle(el).textDecorationLine.includes('underline'));

test("a press on a row's title opens its session", async ({ app, page }) => {
  await app.boot(fixture);
  await title(page).click();
  await expect(tabs(page)).toHaveCount(1);
});

test("a press on a row's lines under its title opens its session", async ({ app, page }) => {
  await app.boot(fixture);
  await row(page, one.title).locator('.card-meta').click();
  await expect(tabs(page)).toHaveCount(1);
});

test("a press on a row's room beside its parts opens nothing", async ({ app, page }) => {
  await app.boot(fixture);
  // Inside the row's padding, before its dot.
  await row(page, one.title).click({ position: { x: 3, y: 10 } });
  await expect(title(page)).toBeVisible();
  await expect(tabs(page)).toHaveCount(0);
});

test("a press on a mark that only informs, such as a child's mark, opens nothing", async ({ app, page }) => {
  await app.boot(asChild);
  await row(page, one.title).locator(CHILD_MARK).click();
  await expect(tabs(page)).toHaveCount(0);
});

test("a drag across a row's title selects its words and opens nothing", async ({ app, page }) => {
  await app.boot(fixture);
  const box = await title(page).boundingBox();
  if (!box) throw new Error('the title has no box');
  await page.mouse.move(box.x + 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(tabs(page)).toHaveCount(0);
  expect(await page.evaluate(() => window.getSelection()?.toString() ?? '')).not.toBe('');
});

test('the title underlines while the pointer is on the part that opens, and not on the room beside it', async ({ app, page }) => {
  await app.boot(fixture);
  expect(await underlined(page)).toBe(false);
  await row(page, one.title).locator('.card-meta').hover();
  await expect.poll(() => underlined(page)).toBe(true);
  await row(page, one.title).hover({ position: { x: 3, y: 10 } });
  await expect.poll(() => underlined(page)).toBe(false);
});

test('the title does not underline while the pointer is on a mark inside the part, which a press there does not reach', async ({ app, page }) => {
  await app.boot(asChild);
  await row(page, one.title).locator('.card-meta').hover();
  await expect.poll(() => underlined(page)).toBe(true);
  await row(page, one.title).locator(CHILD_MARK).hover();
  await expect.poll(() => underlined(page)).toBe(false);
});

test("the title does not underline while the pointer is on a parent's hub, whose press folds its children rather than opening the session", async ({ app, page }) => {
  await app.boot(asChild);
  const parentTitle = row(page, parent.title).locator('.card-title');
  const hub = row(page, parent.title).locator('.parent-mark');
  await row(page, parent.title).locator('.card-meta').hover();
  await expect.poll(() => parentTitle.evaluate((el) => getComputedStyle(el).textDecorationLine.includes('underline'))).toBe(true);
  await hub.hover();
  await expect.poll(() => parentTitle.evaluate((el) => getComputedStyle(el).textDecorationLine.includes('underline'))).toBe(false);
});

test("a row whose folder is gone does not underline its title, since a press there only says why it cannot open", async ({ app, page }) => {
  const gone = session({ id: '00000000-0000-4000-8000-0000000000a2', title: 'Folder gone', cwd: '/nowhere/gone', repoRoot: '/nowhere/gone', cwdExists: false, repoRootExists: false });
  await app.boot({ sessions: [gone], history: { [gone.id]: [] } });
  await expect(row(page, gone.title)).toHaveClass(/\bunstartable\b/);
  await row(page, gone.title).locator('.card-title').hover();
  expect(await row(page, gone.title).locator('.card-title').evaluate((el) => getComputedStyle(el).textDecorationLine.includes('underline'))).toBe(false);
});

test("a finished row's title does not underline, since a press on it opens nothing", async ({ app, page }) => {
  await app.boot({ ...fixture, ...startingOn('done'), finished: { [one.id]: 1 } });
  await title(page).hover();
  await expect(row(page, one.title).locator('.reopen-btn')).toBeVisible();
  expect(await underlined(page)).toBe(false);
});
