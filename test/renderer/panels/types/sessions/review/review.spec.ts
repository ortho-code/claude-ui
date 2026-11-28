import type { Locator, Page } from '@playwright/test';
import type { PrStatus, SessionPr } from '../../../../../../src/shared/types';
import { HOME, PROJECT, session, settingsFileWith } from '../../../../support/fixture';
import { expect, test } from '../../../../support/harness';
import { pickView, row, toastButton, viewMenu } from '../../../../support/window';

// The Review view (docs/architecture/session-list.md § The review), picked from the view menu: two sections, Ready to finish (every linked PR merged or closed) and Untouched 30+ days, of the sessions without a tab, not finished, not set aside and not kept, each section's heading saying why its rows are there.
const DAY = 86_400_000;
// Wednesday 4 November 2026, noon, in the window's own time zone.
const NOW = new Date(2026, 10, 4, 12, 0);
const ago = (days: number): string => new Date(NOW.getTime() - days * DAY).toISOString();
const pr = (number: number): SessionPr => ({ repository: 'acme/app', number, url: `https://github.com/acme/app/pull/${number}` });

const ready = session({ id: '00000000-0000-4000-8000-0000000000e1', title: 'Merged work', lastActivity: ago(3), prs: [pr(1)] });
const old = session({ id: '00000000-0000-4000-8000-0000000000e2', title: 'Old idea', lastActivity: ago(41) });
const fresh = session({ id: '00000000-0000-4000-8000-0000000000e3', title: 'Fresh work', lastActivity: ago(2) });
const open = session({ id: '00000000-0000-4000-8000-0000000000e4', title: 'Open PR', lastActivity: ago(5), prs: [pr(2)] });
const OTHER = `${HOME}/projects/other`;
const elsewhere = session({ id: '00000000-0000-4000-8000-0000000000e5', title: 'Elsewhere old', cwd: OTHER, repoRoot: OTHER, lastActivity: ago(60) });
const all = [ready, old, fresh, open, elsewhere];
const MERGED: PrStatus = { state: 'merged', role: 'own' };
const OPEN: PrStatus = { state: 'open', role: 'own', draft: false, review: null, checks: null, conflict: false, approvals: 0, newCommits: false, reviewAsked: false, changesRequested: [] };
const fixture = {
  sessions: all,
  projectOrder: [PROJECT, OTHER],
  prSeen: { 'acme/app#1': MERGED, 'acme/app#2': OPEN },
  prStatuses: { 'acme/app#1': { ...MERGED, title: 'Ship the scheduler', settledAt: ago(1) }, 'acme/app#2': OPEN },
  history: Object.fromEntries(all.map((s) => [s.id, []])),
};

const setNames = (page: Page): Locator => page.locator('#sessions .flat-section > .section-heading .label');
const section = (page: Page, name: string): Locator => page.locator('#sessions .flat-section', { has: page.locator('.section-heading .label', { hasText: name }) });
const setRows = (page: Page, name: string): Locator => section(page, name).locator('.session .card-title');
const line = (page: Page, title: string): Locator => row(page, title).locator('.meta-text');
const act = (page: Page, name: string): Locator => page.locator(`#bulk-bar [data-act="${name}"]`);
const ticked = (page: Page): Promise<string[]> => page.locator('#sessions .session:has(> .tick.on) .card-title').allTextContents();

/** Select sessions… in the menu on the heading of section `name`. */
async function selectSection(page: Page, name: string): Promise<void> {
  await section(page, name).locator('> .section-heading .section-kebab').click();
  await page.locator('.kebab-menu button.menu-row', { hasText: /^Select sessions…$/ }).click();
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(NOW);
});

test("it holds the project on show's sessions, and every project's in All", async ({ app, page }) => {
  await app.boot(fixture);
  await pickView(page, 'Review');
  await expect(setRows(page, 'Ready to finish')).toHaveText([ready.title]);
  await expect(setRows(page, 'Untouched 30+ days')).toHaveText([old.title]);
  await app.boot({ ...fixture, activeProject: null });
  await pickView(page, 'Review');
  await expect(setRows(page, 'Untouched 30+ days')).toHaveText([elsewhere.title, old.title]);
});

test('views in settings.json changes its sections by their id, the other section and the shared query as shipped', async ({ app, page }) => {
  await app.boot({ ...fixture, settings: settingsFileWith('settings.json', { views: { review: { sections: { untouched: { name: 'Untouched 4+ days', query: 'active:<today-4d' } } } } }) });
  await pickView(page, 'Review');
  await expect(setNames(page)).toHaveText(['Ready to finish', 'Untouched 4+ days']);
  await expect(setRows(page, 'Ready to finish')).toHaveText([ready.title]);
  await expect(setRows(page, 'Untouched 4+ days')).toHaveText([old.title, open.title]);
});

test('with the Review view switched off the view menu does not offer it', async ({ app, page }) => {
  await app.boot({ ...fixture, settings: settingsFileWith('settings.json', { views: { review: { enabled: false } } }) });
  await viewMenu(page).click();
  await expect(page.locator('.kebab-menu button.menu-row', { hasText: /^Review$/ })).toHaveCount(0);
});

test('its sections show each row as it reads anywhere in the list, and what is typed narrows them, as in any view', async ({ app, page }) => {
  await app.boot({ ...fixture, notes: { [old.id]: 'blocked on design' } });
  await pickView(page, 'Review');
  await expect(setNames(page)).toHaveText(['Ready to finish', 'Untouched 30+ days']);
  await expect(line(page, ready.title)).toHaveText('3 d ago · Opus 5.5');
  await expect(row(page, ready.title)).toHaveAttribute('data-tooltip', [ready.title, '3 d ago · Opus 5.5', 'Last active: zo 1 nov, 12:00', '#1 · Ship the scheduler — acme/app · merged di 3 nov, 12:00'].join('\n'));
  await expect(line(page, old.title)).toHaveText('41 d ago · Opus 5.5');
  await expect(row(page, old.title)).toHaveAttribute('data-tooltip', [old.title, '41 d ago · Opus 5.5', 'Last active: do 24 sep, 13:00', 'Note: blocked on design'].join('\n'));
  await expect(page.locator('#query-row')).toBeVisible();
  await expect(page.locator('#bulk-line')).toBeHidden();

  await page.locator('#search').fill('Old');
  await expect(setRows(page, 'Ready to finish')).toHaveCount(0);
  await expect(setRows(page, 'Untouched 30+ days')).toHaveText([old.title]);
});

test('in All a row says which project and group it sits in, ahead of its time', async ({ app, page }) => {
  await app.boot({ ...fixture, activeProject: null, groupState: { groups: [{ id: 'g-ideas', name: 'Ideas', repoRoot: PROJECT }], groupOf: { [old.id]: 'g-ideas' } } });
  await pickView(page, 'Review');
  await expect(line(page, old.title)).toHaveText('demo › Ideas · 41 d ago · Opus 5.5');
  await expect(line(page, elsewhere.title)).toHaveText('other · 60 d ago · Opus 5.5');
});

test("Select sessions… in a section heading's menu ticks that section's rows and no other's", async ({ app, page }) => {
  await app.boot({ ...fixture, activeProject: null });
  await pickView(page, 'Review');
  await section(page, 'Ready to finish').locator('> .section-heading .section-kebab').click();
  await expect(page.locator('.kebab-menu .menu-header')).toContainText('Ready to finish');
  await page.keyboard.press('Escape');
  await selectSection(page, 'Untouched 30+ days');
  await expect(page.locator('#bulk-line .bulk-count')).toHaveText('2 ticked');
  expect(await ticked(page)).toEqual([elsewhere.title, old.title]);
});

test('Keep takes the ticked rows out of the review until 30 days have passed, and Undo brings them back', async ({ app, page }) => {
  await app.boot(fixture);
  await pickView(page, 'Review');
  await selectSection(page, 'Untouched 30+ days');
  await act(page, 'keep').click();
  await expect(page.locator('#toast-message')).toHaveText(`Kept "${old.title}" out of the review`);
  await expect(row(page, old.title)).toHaveCount(0);
  const [[ids, at]] = (await app.calls('keep')) as [string[], number][];
  expect(ids).toEqual([old.id]);
  await toastButton(page, 'Undo').click();
  await expect(row(page, old.title)).toHaveCount(1);
  expect(await app.calls('unkeep')).toEqual([[[old.id]]]);
  expect(at).toBe(NOW.getTime());
});

test('a stamp past its 30 days holds nothing out, and one within them does', async ({ app, page }) => {
  await app.boot({ ...fixture, kept: { [old.id]: NOW.getTime() - 29 * DAY } });
  await pickView(page, 'Review');
  await expect(setRows(page, 'Untouched 30+ days')).toHaveCount(0);
  await app.boot({ ...fixture, kept: { [old.id]: NOW.getTime() - 31 * DAY } });
  await pickView(page, 'Review');
  await expect(setRows(page, 'Untouched 30+ days')).toHaveText([old.title]);
});

test('Set aside… and Finished take a row out too', async ({ app, page }) => {
  await app.boot(fixture);
  await pickView(page, 'Review');
  await selectSection(page, 'Untouched 30+ days');
  await act(page, 'set-aside').click();
  await page.locator('#set-aside-choices button', { hasText: /^Whenever$/ }).click();
  await page.locator('#set-aside-ok').click();
  await expect(row(page, old.title)).toHaveCount(0);
  await row(page, ready.title).click();
  await act(page, 'finish').click();
  await expect(page.locator('#toast-message')).toHaveText(`Finished "${ready.title}"`);
  await expect(page.locator('#sessions .session')).toHaveCount(0);
});

test('with PR status off, Ready to finish holds nothing and its line says why', async ({ app, page }) => {
  await app.boot({ ...fixture, settings: settingsFileWith('settings.json', { prStatus: false }) });
  await pickView(page, 'Review');
  await expect(setRows(page, 'Ready to finish')).toHaveCount(0);
  await expect(page.locator('.flat-section .flat-note').first()).toHaveText("PR status is off in Settings, so what GitHub says of these sessions' PRs is not known.");
  await expect(setRows(page, 'Untouched 30+ days')).toHaveText([old.title]);
});

test('a row whose session gets a tab leaves the review', async ({ app, page }) => {
  await app.boot(fixture);
  await pickView(page, 'Review');
  await row(page, old.title).locator('.session-kebab').click();
  await page.locator('.kebab-menu button.menu-row', { hasText: /^Open$/ }).click();
  await expect(row(page, old.title)).toHaveCount(0);
  await expect(setRows(page, 'Ready to finish')).toHaveText([ready.title]);
});

test("a section's heading stays in sight at the top of the list while its rows scroll under it, as a project's does", async ({ app, page }) => {
  const many = Array.from({ length: 40 }, (_, i) => session({ id: `00000000-0000-4000-8000-0000000001${String(i).padStart(2, '0')}`, title: `Old ${i}`, lastActivity: ago(40 + i) }));
  await app.boot({ ...fixture, sessions: [...all, ...many], history: Object.fromEntries([...all, ...many].map((s) => [s.id, []])) });
  await pickView(page, 'Review');
  const list = page.locator('#sessions');
  const heading = section(page, 'Untouched').locator('> .section-heading');
  await list.evaluate((el) => (el.scrollTop = el.scrollHeight / 2));
  const [listTop, headingTop] = await Promise.all([list.evaluate((el) => el.getBoundingClientRect().top), heading.evaluate((el) => el.getBoundingClientRect().top)]);
  expect(Math.round(headingTop)).toBe(Math.round(listTop));
});

test('a session with a tab is left to its tab', async ({ app, page }) => {
  await app.boot({ ...fixture, sessions: [ready, fresh], openSessions: [ready.id] });
  await pickView(page, 'Review');
  await expect(page.locator('#sessions .session')).toHaveCount(0);
});

test("a folded section's Select sessions… says to unfold it first, as it draws no rows to tick", async ({ app, page }) => {
  // Unavailable items dimmed rather than left out, so its reason can be read.
  await app.boot({ ...fixture, statuses: { [fresh.id]: 'waiting' }, openSessions: [fresh.id], settings: settingsFileWith('settings.json', { unavailableItems: 'dim' }) });
  await pickView(page, 'Now');
  const needsYou = section(page, 'Needs you');
  await needsYou.locator('> .section-heading').click();
  await needsYou.locator('> .section-heading .section-kebab').click();
  await expect(page.locator('.kebab-menu button.menu-row', { hasText: /^Select sessions…$/ })).toHaveAttribute('data-tooltip', 'Folded: unfold it to select its sessions');
});
