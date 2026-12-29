import type { Page } from '@playwright/test';
import { defaultUi } from '../../../../../../src/shared/config/defaults';
import { HOME, PROJECT, session } from '../../../../support/fixture';
import { expect, test } from '../../../../support/harness';
import { topCornerFilled } from '../../../../support/looks';
import { chooseProject, groupHeading, menuItem, rows } from '../../../../support/window';
import { onStandIns } from '../../../../plugins/stand-ins';

// The list keeps where you scrolled it, across a repaint and across a restart; a new filter or another project starts it at its top, since the rows it scrolled through are gone.
const NOW = new Date('2026-09-30T12:00:00.000Z');
const OTHER = `${HOME}/projects/other`;
const many = Array.from({ length: 40 }, (_, i) =>
  session({ id: `00000000-0000-4000-8000-0000000001${String(i).padStart(2, '0')}`, title: `Session ${String(i + 1).padStart(2, '0')}`, lastActivity: new Date(NOW.getTime() - (i + 1) * 60_000).toISOString() }),
);
const others = Array.from({ length: 40 }, (_, i) =>
  session({
    id: `00000000-0000-4000-8000-0000000002${String(i).padStart(2, '0')}`,
    title: `Other ${String(i + 1).padStart(2, '0')}`,
    cwd: OTHER,
    repoRoot: OTHER,
    lastActivity: new Date(NOW.getTime() - (i + 1) * 60_000).toISOString(),
  }),
);
const fixture = { sessions: many };
const twoProjects = { sessions: [...many, ...others], projectOrder: [PROJECT, OTHER] };

const grouped = { sessions: many, ...onStandIns({ shelves: [{ id: 'g-many', name: 'Many', project: PROJECT }], on: Object.fromEntries(many.map((one) => [one.id, 'g-many'])) }) };

const scrolled = (page: Page): Promise<number> => page.locator('#sessions').evaluate((list) => list.scrollTop);
const scrollTo = (page: Page, top: number): Promise<void> =>
  page.locator('#sessions').evaluate((list, to) => {
    list.scrollTop = to;
  }, top);

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(NOW);
});

test('a repaint keeps the scroll, and a new filter starts the list at its top', async ({ app, page }) => {
  await app.boot(fixture);
  await expect(rows(page)).toHaveCount(many.length);
  await scrollTo(page, 400);
  expect(await scrolled(page)).toBe(400);

  // A status drawn on a row is not a new list.
  expect(await app.emit('onSessionStatus', many[0].id, 'waiting', '', 'Notification')).toBe(1);
  await expect(rows(page).first().locator('.nudge')).toHaveClass(/\bwaiting\b/);
  expect(await scrolled(page)).toBe(400);

  // Each of these still lists every session, so the top is where the filter put it, not where a shorter list left it.
  await page.locator('#filter-toggle').click();
  await page.locator('#search').fill('Session');
  await expect.poll(() => scrolled(page)).toBe(0);
  await scrollTo(page, 400);
  await page.locator('#date-presets [data-range="30d"]').click();
  await expect.poll(() => scrolled(page)).toBe(0);
});

test("a press on a row opens its session and leaves the list where it was scrolled", async ({ app, page }) => {
  await app.boot({ ...fixture, history: { [many[20].id]: [] } });
  await expect(rows(page)).toHaveCount(many.length);
  const pressed = rows(page).filter({ hasText: many[20].title });
  // The row in the middle of the list, where a reveal would have moved it up under the project's heading.
  await page.locator('#sessions').evaluate((list, title) => {
    const row = [...list.querySelectorAll<HTMLElement>('.session')].find((one) => one.textContent.includes(title))!;
    list.scrollTop = row.offsetTop - list.clientHeight / 2;
  }, many[20].title);
  const before = await scrolled(page);
  expect(before).toBeGreaterThan(0);
  await expect(pressed).toBeInViewport();
  await pressed.locator('.card-title').click();
  await expect(page.locator('#tabbar .tab.active')).toContainText(many[20].title);
  expect(await scrolled(page)).toBe(before);
});

test('choosing the filter that is already on is not a new filter, so a later repaint keeps the scroll', async ({ app, page }) => {
  await app.boot(fixture);
  await expect(rows(page)).toHaveCount(many.length);
  await page.locator('#filter-toggle').click();
  await page.locator('#date-presets [data-range="any"]').click();
  await scrollTo(page, 400);
  expect(await scrolled(page)).toBe(400);

  // Something the list draws, and nothing about the filter.
  expect(await app.emit('onSessionModel', many[0].id, 'claude-sonnet-5-5')).toBe(1);
  await expect(rows(page).first().locator('.card-meta')).toContainText('Sonnet 5.5');
  expect(await scrolled(page)).toBe(400);
});

test('choosing a project starts the list at its top, and so does going back to All', async ({ app, page }) => {
  await app.boot({ ...twoProjects, activeProject: null });
  await expect(rows(page)).toHaveCount(many.length + others.length);
  await scrollTo(page, 400);
  expect(await scrolled(page)).toBe(400);
  await chooseProject(page, 'other');
  await expect(rows(page)).toHaveCount(others.length);
  await expect.poll(() => scrolled(page)).toBe(0);
  await scrollTo(page, 400);
  expect(await scrolled(page)).toBe(400);
  await chooseProject(page, 'All');
  await expect(rows(page)).toHaveCount(many.length + others.length);
  await expect.poll(() => scrolled(page)).toBe(0);
});

test('a project left with no sessions falls back to All with the list at its top', async ({ app, page }) => {
  await app.boot({ ...twoProjects, activeProject: OTHER });
  await expect(rows(page)).toHaveCount(others.length);
  await scrollTo(page, 400);
  expect(await scrolled(page)).toBe(400);
  // As main would list it next, with the other project's transcripts gone.
  await app.listOnDisk(many);
  await expect(page.locator('#switcher-name')).toHaveText('All');
  await expect(rows(page)).toHaveCount(many.length);
  await expect.poll(() => scrolled(page)).toBe(0);
});

test('a new session in another project shows that project, the list at its top', async ({ app, page }) => {
  await app.boot({ ...twoProjects, activeProject: OTHER, pickFolder: PROJECT });
  await expect(rows(page)).toHaveCount(others.length);
  await scrollTo(page, 400);
  expect(await scrolled(page)).toBe(400);
  await page.locator('#new-session-caret').click();
  await menuItem(page, 'In another folder…').click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  await expect(page.locator('#switcher-name')).toHaveText('demo');
  // And main keeps it, as it keeps a choice made in the switcher.
  expect(await app.calls('setActiveProject')).toEqual([[PROJECT]]);
  await expect.poll(() => scrolled(page)).toBe(0);
});

test('a new session in another project with All on show stays in All', async ({ app, page }) => {
  await app.boot({ ...twoProjects, activeProject: null, pickFolder: PROJECT });
  await page.locator('#new-session-caret').click();
  await menuItem(page, 'In another folder…').click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  await expect(page.locator('#switcher-name')).toHaveText('All');
  expect(await app.calls('setActiveProject')).toEqual([]);
});

test('where the list was scrolled to is saved', async ({ app, page }) => {
  await app.boot(fixture);
  await expect(rows(page)).toHaveCount(many.length);
  await scrollTo(page, 300);
  await expect.poll(async () => (await app.saved())?.scrollTop).toBe(300);
});

test('a scroll stored last time is where the list opens', async ({ app, page }) => {
  await app.boot({ ...fixture, uiState: { ...defaultUi(), scrollTop: 300 } });
  await expect(rows(page)).toHaveCount(many.length);
  await expect.poll(() => scrolled(page)).toBe(300);
});

test("a group's heading is rounded at rest and square along its top while pinned, so no row shows in its top corners", async ({ app, page }) => {
  await app.boot(grouped);
  const heading = groupHeading(page, 'Many');
  await expect.poll(() => topCornerFilled(heading)).toBe(false);
  await scrollTo(page, 400);
  await expect.poll(() => topCornerFilled(heading)).toBe(true);
});

test("a pinned group's heading meets the project heading's bottom edge, with no gap between them", async ({ app, page }) => {
  await app.boot(grouped);
  await scrollTo(page, 400);
  const projectBottom = (): Promise<number> => page.locator('#sessions .project > .section-heading').evaluate((el) => el.getBoundingClientRect().bottom);
  const groupTop = (): Promise<number> => groupHeading(page, 'Many').evaluate((el) => el.getBoundingClientRect().top);
  await expect.poll(async () => (await groupTop()) - (await projectBottom())).toBe(0);
});
