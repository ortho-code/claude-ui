import type { Locator, Page } from '@playwright/test';
import { PROJECT, session, settingsFileWith, startingOn } from '../../../../support/fixture';
import { expect, test } from '../../../../support/harness';
import { pickView } from '../../../../support/window';

// The view card: a button beside the view menu opens, beside the list, the view on show in words, its queries as written, and the filter in force under them.
const one = session({ id: '00000000-0000-4000-8000-0000000000c1', title: 'One' });
const fixture = { sessions: [one], activeProject: PROJECT, history: { [one.id]: [] } };
const toggle = (page: Page): Locator => page.locator('#view-card-toggle');
const card = (page: Page): Locator => page.locator('#view-card');
const lineOf = (page: Page, label: string): Locator => card(page).locator('.view-card-line', { has: page.locator('.view-card-key', { hasText: new RegExp(`^${label}$`) }) });

test('the card says the view on show, its query as written, how it lays out, and where it comes from', async ({ app, page }) => {
  await app.boot(fixture);
  await expect(card(page)).toBeHidden();
  await toggle(page).click();
  await expect(card(page)).toBeVisible();
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(card(page).locator('.view-card-name')).toHaveText('Everything');
  await expect(card(page).locator('.view-card-origin')).toHaveText("everything · the app's");
  await expect(lineOf(page, 'Query').locator('.view-card-query')).toHaveText('none');
  await expect(lineOf(page, 'Group by')).toContainText('By project and group');
  await expect(lineOf(page, 'Sort')).toContainText('Last worked on first');
  await expect(lineOf(page, 'First')).toHaveCount(0);
  await expect(lineOf(page, 'Your filter')).toHaveCount(0);
});

test('the filter in force shows under the view, and follows what is typed while the card is open', async ({ app, page }) => {
  await app.boot(fixture);
  await toggle(page).click();
  await page.locator('#search').fill('is:finished');
  await expect(lineOf(page, 'Your filter').locator('.view-card-query')).toHaveText('is:finished');
});

test('the card follows a pick of another view while open, and says an empty query is none', async ({ app, page }) => {
  await app.boot({ ...fixture, ...startingOn('open') });
  await toggle(page).click();
  await expect(lineOf(page, 'Query').locator('.view-card-query')).toHaveText('-is:finished');
  await pickView(page, 'Everything');
  await expect(card(page).locator('.view-card-name')).toHaveText('Everything');
  await expect(lineOf(page, 'Query').locator('.view-card-query')).toHaveText('none');
});

test('a view with sections lists each section with its query and order', async ({ app, page }) => {
  await app.boot({ ...fixture, ...startingOn('split') });
  await toggle(page).click();
  await expect(card(page).locator('.view-card-section-name')).toHaveText(['Asking', 'The rest']);
  await expect(card(page).locator('.view-card-section .view-card-query')).toHaveText(['is:asking', 'none']);
  await expect(card(page).locator('.view-card-section').first()).toContainText('Last worked on first');
});

test('the card names a change made in settings.json, and a view of yours as yours, with what it floats first', async ({ app, page }) => {
  const worktrees = { id: 'worktrees', name: 'Worktrees', query: 'is:worktree', groupBy: 'none', sort: 'activity', floats: 'is:running' };
  await app.boot({ ...fixture, settings: settingsFileWith('settings.json', { views: { everything: { query: 'is:worktree' } } }), yourViews: [{ name: 'worktrees.jsonc', json: worktrees }] });
  await toggle(page).click();
  await expect(card(page).locator('.view-card-origin')).toHaveText("everything · the app's, query changed in settings.json");
  await pickView(page, 'Worktrees');
  await expect(card(page).locator('.view-card-origin')).toHaveText('worktrees · yours, in views/');
  await expect(lineOf(page, 'First').locator('.view-card-query')).toHaveText('is:running');
});

test('the card names the plugin a view comes from', async ({ app, page }) => {
  const due = { id: 'due', name: 'Due', query: 'is:worktree', groupBy: 'none', sort: 'activity' };
  await app.boot({ ...fixture, pluginViews: { 'acme/todo': [{ name: 'views/due.jsonc', json: due }] } });
  await pickView(page, 'Due');
  await toggle(page).click();
  await expect(card(page).locator('.view-card-origin')).toHaveText('acme/todo/due · the plugin acme/todo');
});

test('the card names a change settings.json makes to a plugin’s view, as it does for the app’s', async ({ app, page }) => {
  const due = { id: 'due', name: 'Due', query: 'is:worktree', groupBy: 'none', sort: 'activity' };
  await app.boot({ ...fixture, settings: settingsFileWith('settings.json', { views: { 'acme/todo/due': { name: 'Soon' } } }), pluginViews: { 'acme/todo': [{ name: 'views/due.jsonc', json: due }] } });
  await pickView(page, 'Soon');
  await toggle(page).click();
  await expect(card(page).locator('.view-card-origin')).toHaveText('acme/todo/due · the plugin acme/todo, name changed in settings.json');
});

test('Esc or the button shuts the card, and opening the filters shuts it too', async ({ app, page }) => {
  await app.boot(fixture);
  await toggle(page).click();
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeHidden();
  await toggle(page).click();
  await toggle(page).click();
  await expect(card(page)).toBeHidden();
  await toggle(page).click();
  await page.locator('#filter-toggle').click();
  await expect(page.locator('#filters-card')).toBeVisible();
  await expect(card(page)).toBeHidden();
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
});
