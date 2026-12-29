import type { Locator, Page } from '@playwright/test';
import { PROJECT, session, startingOn } from '../../../../support/fixture';
import { type App, expect, test } from '../../../../support/harness';
import { groupHeading, projectHeading, row, toastButton, pickView } from '../../../../support/window';
import { onStandIns } from '../../../../plugins/stand-ins';

// Selecting several (docs/architecture/session-list.md § Selecting several): Select sessions… in a heading's menu, or Select… in a row's, puts the list in bulk mode with those rows ticked; a press on a row then ticks it rather than opening it, a Shift+press ticks a run, a heading's box ticks every row under it, and Done or Esc in the list ends it.
const a = session({ id: '00000000-0000-4000-8000-0000000000a1', title: 'Alpha', lastActivity: '2026-09-30T10:00:00.000Z' });
const b = session({ id: '00000000-0000-4000-8000-0000000000a2', title: 'Bravo', lastActivity: '2026-09-30T09:00:00.000Z' });
const c = session({ id: '00000000-0000-4000-8000-0000000000a3', title: 'Charlie', lastActivity: '2026-09-30T08:00:00.000Z' });
const d = session({ id: '00000000-0000-4000-8000-0000000000a4', title: 'Delta', lastActivity: '2026-09-30T07:00:00.000Z' });
const fixture = { sessions: [a, b, c, d], ...onStandIns({ shelves: [{ id: 'g-work', name: 'Work', project: PROJECT }], on: { [a.id]: 'g-work', [b.id]: 'g-work' } }), history: { [a.id]: [], [b.id]: [], [c.id]: [], [d.id]: [] } };

const line = (page: Page): Locator => page.locator('#bulk-line');
const box = (scope: Locator): Locator => scope.locator(':scope > .tick');
const ticked = (page: Page): Promise<string[]> => page.locator('#sessions .session:has(> .tick.on) .card-title').allTextContents();

async function headingMenu(page: Page, heading: Locator, kebab: string, item: string): Promise<Locator> {
  await heading.locator(kebab).click();
  return page.locator('.kebab-menu:not(.submenu) button.menu-row', { hasText: new RegExp(`^${item}$`) });
}

test("a group's Select sessions… ticks its rows and only them, and a press on a row then ticks it and opens nothing", async ({ app, page }) => {
  await app.boot(fixture);
  await expect(box(row(page, a.title))).toBeHidden();
  await (await headingMenu(page, groupHeading(page, 'Work'), '.group-kebab', 'Select sessions…')).click();
  await expect(line(page)).toBeVisible();
  await expect(line(page).locator('.bulk-count')).toHaveText('2 ticked');
  expect(await ticked(page)).toEqual([a.title, b.title]);
  await expect(box(groupHeading(page, 'Work'))).toHaveAttribute('aria-checked', 'true');
  await expect(box(projectHeading(page, 'demo'))).toHaveAttribute('aria-checked', 'mixed');

  await row(page, c.title).click();
  expect(await ticked(page)).toEqual([a.title, b.title, c.title]);
  await row(page, a.title).click();
  expect(await ticked(page)).toEqual([b.title, c.title]);
  expect(await app.calls('startTerminal')).toEqual([]);
});

test("a press on a row's box ticks it, and another press unticks it", async ({ app, page }) => {
  await app.boot(fixture);
  await (await headingMenu(page, groupHeading(page, 'Work'), '.group-kebab', 'Select sessions…')).click();
  expect(await ticked(page)).toEqual([a.title, b.title]);
  await box(row(page, c.title)).click();
  expect(await ticked(page)).toEqual([a.title, b.title, c.title]);
  await box(row(page, a.title)).click();
  expect(await ticked(page)).toEqual([b.title, c.title]);
  expect(await app.calls('startTerminal')).toEqual([]);
});

test("a Shift+press on a row's title after a press on another row's title ticks the run between them", async ({ app, page }) => {
  await app.boot(fixture);
  await (await headingMenu(page, groupHeading(page, 'Work'), '.group-kebab', 'Select sessions…')).click();
  await row(page, a.title).locator('.card-title').click();
  expect(await ticked(page)).toEqual([b.title]);
  await row(page, d.title).locator('.card-title').click({ modifiers: ['Shift'] });
  expect(await ticked(page)).toEqual([a.title, b.title, c.title, d.title]);
});

test("a Shift+press ticks the run from the row last pressed, and a heading's box ticks or unticks every row under it", async ({ app, page }) => {
  await app.boot(fixture);
  await row(page, a.title).locator('.session-kebab').click();
  await page.locator('.kebab-menu button.menu-row', { hasText: /^Select…$/ }).click();
  expect(await ticked(page)).toEqual([a.title]);
  await row(page, d.title).click({ modifiers: ['Shift'] });
  expect(await ticked(page)).toEqual([a.title, b.title, c.title, d.title]);

  await box(projectHeading(page, 'demo')).click();
  expect(await ticked(page)).toEqual([]);
  await box(groupHeading(page, 'Work')).click();
  expect(await ticked(page)).toEqual([a.title, b.title]);
  // The box ticks; it does not fold the group.
  await expect(row(page, a.title)).toBeVisible();
});

test('Done, and Esc in the list, end bulk mode', async ({ app, page }) => {
  await app.boot(fixture);
  await (await headingMenu(page, projectHeading(page, 'demo'), '.project-kebab', 'Select sessions…')).click();
  await expect(line(page).locator('.bulk-count')).toHaveText('4 ticked');
  await page.locator('#bulk-done').click();
  await expect(line(page)).toBeHidden();
  await expect(page.locator('#bulk-bar')).toBeHidden();
  await expect(box(row(page, a.title))).toBeHidden();

  await (await headingMenu(page, projectHeading(page, 'demo'), '.project-kebab', 'Select sessions…')).click();
  await row(page, a.title).click();
  await page.keyboard.press('Escape');
  await expect(line(page)).toBeHidden();
  // Out of bulk mode a press opens the session again.
  await row(page, c.title).click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
});

test('Esc typed in a terminal is claude\'s, and leaves bulk mode on', async ({ app, page }) => {
  await app.boot(fixture);
  await row(page, c.title).click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  await (await headingMenu(page, groupHeading(page, 'Work'), '.group-kebab', 'Select sessions…')).click();
  await page.locator('.xterm-helper-textarea').first().focus();
  await page.keyboard.press('Escape');
  await expect(line(page)).toBeVisible();
});

test('a search that hides a ticked row keeps it ticked and says so, and the bar never acts on a row out of sight', async ({ app, page }) => {
  await app.boot(fixture);
  await (await headingMenu(page, groupHeading(page, 'Work'), '.group-kebab', 'Select sessions…')).click();
  await page.locator('#filter-toggle').click();
  await page.locator('#search').fill('Alpha');
  await expect(line(page).locator('.bulk-count')).toHaveText('2 ticked');
  await expect(line(page).locator('.bulk-hidden')).toHaveText('1 not on show');
  await page.locator('#bulk-bar [data-act="finish"]').click();
  await expect.poll(() => app.calls('finish')).toEqual([[[a.id]]]);
});

const hidden = (page: Page): Locator => line(page).locator('.bulk-hidden');

test('picking the Finished view and going back keeps bulk mode and its ticks, the line counting every one and the bar acting on those on show, offering what fits them', async ({ app, page }) => {
  await app.boot({ ...fixture, ...startingOn('open'), finished: { [d.id]: 1 } });
  await (await headingMenu(page, groupHeading(page, 'Work'), '.group-kebab', 'Select sessions…')).click();
  await expect(line(page).locator('.bulk-count')).toHaveText('2 ticked');
  await expect(hidden(page)).toBeHidden();
  await pickView(page, 'Done');
  await expect(line(page)).toBeVisible();
  await expect(line(page).locator('.bulk-count')).toHaveText('2 ticked');
  await expect(hidden(page)).toHaveText('2 not on show');
  await expect(page.locator('#bulk-bar button:visible')).toHaveText(['Unfinished', 'Delete…']);
  await row(page, d.title).click();
  await expect(line(page).locator('.bulk-count')).toHaveText('3 ticked');
  await pickView(page, 'Open');
  await expect(line(page).locator('.bulk-count')).toHaveText('3 ticked');
  await expect(hidden(page)).toHaveText('1 not on show');
  expect(await ticked(page)).toEqual([a.title, b.title]);
  await expect(page.locator('#bulk-bar button:visible')).toHaveText(['Finished', 'Stop', 'Put on shelf', 'Close tab']);
});

const titles = (page: Page): Promise<string[]> => page.locator('#sessions .session .card-title').allTextContents();
const back = (page: Page): Locator => line(page).getByRole('button', { name: 'Back' });

/** Two finished sessions ticked, then Unfinished picked, so both are ticked and not on show. */
async function tickedOutOfSight(app: App, page: Page): Promise<void> {
  await app.boot({ ...fixture, ...startingOn('open'), finished: { [c.id]: 1, [d.id]: 2 } });
  await pickView(page, 'Done');
  await (await headingMenu(page, projectHeading(page, 'demo'), '.project-kebab', 'Select sessions…')).click();
  await pickView(page, 'Open');
  await expect(hidden(page)).toHaveText('2 not on show');
}

test('a press on what is not on show lists every ticked session flat, the filters set aside, and Back puts the list back as it was', async ({ app, page }) => {
  await tickedOutOfSight(app, page);
  await page.locator('#search').fill('Alpha');
  await hidden(page).click();
  await expect.poll(() => titles(page)).toEqual([c.title, d.title]);
  await expect(line(page).locator('.bulk-showing')).toHaveText('Showing what is ticked');
  await expect(line(page).locator('.bulk-showing')).toBeVisible();
  await expect(hidden(page)).toBeHidden();
  await expect(page.locator('#query-row')).toBeHidden();
  // Each row says where it sits, its project too, as in All.
  await expect(row(page, c.title).locator('.meta-text')).toContainText('demo');
  // The bar acts on everything ticked, all of it on show now.
  await expect(page.locator('#bulk-bar button:visible')).toHaveText(['Unfinished', 'Delete…']);

  await back(page).click();
  await expect(line(page).locator('.bulk-showing')).toBeHidden();
  await expect(page.locator('#query-row')).toBeVisible();
  await expect(page.locator('#search')).toHaveValue('Alpha');
  await expect.poll(() => titles(page)).toEqual([a.title]);
  await expect(hidden(page)).toHaveText('2 not on show');
});

test('a row unticked while showing what is ticked stays on show until Back, and Done ends it as everywhere', async ({ app, page }) => {
  await tickedOutOfSight(app, page);
  await hidden(page).click();
  await row(page, d.title).click();
  await expect(line(page).locator('.bulk-count')).toHaveText('1 ticked');
  await expect.poll(() => titles(page)).toEqual([c.title, d.title]);
  await expect(row(page, d.title).locator(':scope > .tick')).not.toHaveClass(/\bon\b/);

  await line(page).getByRole('button', { name: 'Done' }).click();
  await expect(line(page)).toBeHidden();
  await expect(page.locator('#query-row')).toBeVisible();
  await expect.poll(() => titles(page)).toEqual([a.title, b.title]);
});

test('in the finished view the bar makes unfinished or deletes, and offers nothing that works a session', async ({ app, page }) => {
  await app.boot({ ...fixture, ...startingOn('open'), finished: { [c.id]: 1, [d.id]: 2 } });
  await pickView(page, 'Done');
  await row(page, c.title).locator('.session-kebab').click();
  await page.locator('.kebab-menu button.menu-row', { hasText: /^Select…$/ }).click();
  await expect(page.locator('#bulk-bar button:visible')).toHaveText(['Unfinished', 'Delete…']);
  // A press ticks, rather than doing nothing as it does on a finished row otherwise.
  await row(page, d.title).click();
  expect(await ticked(page)).toEqual([c.title, d.title]);

  await page.locator('#bulk-bar [data-act="unfinish"]').click();
  await expect(page.locator('#toast-message')).toHaveText('Unfinished 2 sessions');
  expect(await app.calls('unfinish')).toEqual([[[c.id, d.id]]]);
  await expect(row(page, c.title)).toHaveCount(0);
  await toastButton(page, 'Undo').click();
  await expect(row(page, c.title)).toHaveCount(1);
  expect(await app.calls('finish')).toEqual([[[c.id, d.id]]]);
});

test('Delete… in the finished view asks once for every ticked session, then moves each to the trash', async ({ app, page }) => {
  await app.boot({ ...fixture, ...startingOn('open'), finished: { [c.id]: 1, [d.id]: 2 } });
  await pickView(page, 'Done');
  await (await headingMenu(page, projectHeading(page, 'demo'), '.project-kebab', 'Select sessions…')).click();
  await page.locator('#bulk-bar [data-act="delete"]').click();
  await expect(page.locator('#confirm-message')).toHaveText('Delete 2 sessions?');
  await page.locator('#confirm-cancel').click();
  expect(await app.calls('deleteSession')).toEqual([]);

  await page.locator('#bulk-bar [data-act="delete"]').click();
  await page.locator('#confirm-ok').click();
  await expect.poll(async () => (await app.calls('deleteSession')).map(([id]) => id).sort()).toEqual([c.id, d.id].sort());
  await expect(row(page, c.title)).toHaveCount(0);
  await expect(row(page, d.title)).toHaveCount(0);
});
