import type { Locator, Page } from '@playwright/test';
import { HOME, PROJECT, session, settingsFileWith, type BridgeFixture } from '../../../../support/fixture';
import { expect, test } from '../../../../support/harness';
import { pickView, row } from '../../../../support/window';
import { onStandIns } from '../../../../plugins/stand-ins';

// A view with sections in the session list (docs/architecture/session-list.md § Views with sections): its rows read as anywhere in the list, its headings stay in sight and offer Select sessions…, and `views` in settings.json changes a section by its id.
const DAY = 86_400_000;
// Wednesday 4 November 2026, noon, in the window's own time zone.
const NOW = new Date(2026, 10, 4, 12, 0);
const ago = (days: number): string => new Date(NOW.getTime() - days * DAY).toISOString();

const fresh = session({ id: '00000000-0000-4000-8000-0000000000a1', title: 'Fresh work', lastActivity: ago(3) });
const old = session({ id: '00000000-0000-4000-8000-0000000000a2', title: 'Old idea', lastActivity: ago(41) });
const middling = session({ id: '00000000-0000-4000-8000-0000000000a3', title: 'Middling', lastActivity: ago(5) });
const OTHER = `${HOME}/projects/other`;
const elsewhere = session({ id: '00000000-0000-4000-8000-0000000000a4', title: 'Elsewhere old', cwd: OTHER, repoRoot: OTHER, lastActivity: ago(60) });
const all = [fresh, old, middling, elsewhere];

/** A plugin's view of two sections by age, each row with its time, which `views` in settings.json can change by the plugin's full id. */
const AGING: BridgeFixture['pluginViews'] = {
  'acme/aging': [
    {
      name: 'views/aging.jsonc',
      json: {
        id: 'aging',
        name: 'Aging',
        query: '',
        sections: [
          { id: 'recent', name: 'This week', query: 'active:>=today-4d', sort: 'activity', lines: 'time', folds: true },
          { id: 'old', name: 'Untouched 30+ days', query: 'active:<today-30d', sort: 'activity-oldest', lines: 'time', folds: true },
        ],
      },
    },
  ],
};
const fixture: Partial<BridgeFixture> = { sessions: all, activeProject: PROJECT, projectOrder: [PROJECT, OTHER], pluginViews: AGING, history: Object.fromEntries(all.map((s) => [s.id, []])) };

const setNames = (page: Page): Locator => page.locator('#sessions .flat-section > .section-heading .label');
const section = (page: Page, name: string): Locator => page.locator('#sessions .flat-section', { has: page.locator('.section-heading .label', { hasText: name }) });
const setRows = (page: Page, name: string): Locator => section(page, name).locator('.session .card-title');
const line = (page: Page, title: string): Locator => row(page, title).locator('.meta-text');
const ticked = (page: Page): Promise<string[]> => page.locator('#sessions .session:has(> .tick.on) .card-title').allTextContents();

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(NOW);
});

test("views in settings.json changes a section by its id, the other section and the shared query as the plugin wrote them", async ({ app, page }) => {
  await app.boot({ ...fixture, settings: settingsFileWith('settings.json', { views: { 'acme/aging/aging': { sections: { old: { name: 'Untouched 4+ days', query: 'active:<today-4d' } } } } }) });
  await pickView(page, 'Aging');
  await expect(setNames(page)).toHaveText(['This week', 'Untouched 4+ days']);
  await expect(setRows(page, 'This week')).toHaveText([fresh.title]);
  await expect(setRows(page, 'Untouched 4+ days')).toHaveText([old.title, middling.title]);
});

test('its sections show each row as it reads anywhere in the list, and what is typed narrows them, as in any view', async ({ app, page }) => {
  await app.boot(fixture);
  await pickView(page, 'Aging');
  await expect(line(page, fresh.title)).toHaveText('3 d ago · Opus 5.5');
  await expect(line(page, old.title)).toHaveText('41 d ago · Opus 5.5');
  await expect(page.locator('#query-row')).toBeVisible();
  await page.locator('#search').fill('Old');
  await expect(setRows(page, 'This week')).toHaveCount(0);
  await expect(setRows(page, 'Untouched 30+ days')).toHaveText([old.title]);
});

test('in All a row says which project and group it sits in, ahead of its time', async ({ app, page }) => {
  await app.boot({ ...fixture, activeProject: null, ...onStandIns({ shelves: [{ id: 'g-ideas', name: 'Ideas', project: PROJECT }], on: { [old.id]: 'g-ideas' } }) });
  await pickView(page, 'Aging');
  await expect(line(page, old.title)).toHaveText('demo › Ideas · 41 d ago · Opus 5.5');
  await expect(line(page, elsewhere.title)).toHaveText('other · 60 d ago · Opus 5.5');
});

test("Select sessions… in a section heading's menu ticks that section's rows and no other's", async ({ app, page }) => {
  await app.boot({ ...fixture, activeProject: null });
  await pickView(page, 'Aging');
  await section(page, 'This week').locator('> .section-heading .section-kebab').click();
  await expect(page.locator('.kebab-menu .menu-header')).toContainText('This week');
  await page.keyboard.press('Escape');
  await section(page, 'Untouched 30+ days').locator('> .section-heading .section-kebab').click();
  await page.locator('.kebab-menu button.menu-row', { hasText: /^Select sessions…$/ }).click();
  await expect(page.locator('#bulk-line .bulk-count')).toHaveText('2 ticked');
  expect(await ticked(page)).toEqual([elsewhere.title, old.title]);
});

test("a folded section's Select sessions… says to unfold it first, as it draws no rows to tick", async ({ app, page }) => {
  // Unavailable items dimmed rather than left out, so its reason can be read.
  await app.boot({ ...fixture, settings: settingsFileWith('settings.json', { unavailableItems: 'dim' }) });
  await pickView(page, 'Aging');
  const week = section(page, 'This week');
  await week.locator('> .section-heading').click();
  await week.locator('> .section-heading .section-kebab').click();
  await expect(page.locator('.kebab-menu button.menu-row', { hasText: /^Select sessions…$/ })).toHaveAttribute('data-tooltip', 'Folded: unfold it to select its sessions');
});

test("a section's heading stays in sight at the top of the list while its rows scroll under it, as a project's does", async ({ app, page }) => {
  const many = Array.from({ length: 40 }, (_, i) => session({ id: `00000000-0000-4000-8000-0000000001${String(i).padStart(2, '0')}`, title: `Old ${i}`, lastActivity: ago(40 + i) }));
  await app.boot({ ...fixture, sessions: [...all, ...many], history: Object.fromEntries([...all, ...many].map((s) => [s.id, []])) });
  await pickView(page, 'Aging');
  const list = page.locator('#sessions');
  const heading = section(page, 'Untouched').locator('> .section-heading');
  await list.evaluate((el) => (el.scrollTop = el.scrollHeight / 2));
  const [listTop, headingTop] = await Promise.all([list.evaluate((el) => el.getBoundingClientRect().top), heading.evaluate((el) => el.getBoundingClientRect().top)]);
  expect(Math.round(headingTop)).toBe(Math.round(listTop));
});
