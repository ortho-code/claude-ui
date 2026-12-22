import type { Page } from '@playwright/test';
import { defaultUi } from '../../../../../../src/shared/config/defaults';
import { session, sorted } from '../../../../support/fixture';
import { expect, test, type App } from '../../../../support/harness';
import { sortedTitles, tabLabel } from '../../../../support/window';

// The query field narrows the list by what it says; which session meets which term is the fields', unit-tested on their own, so this holds the wiring and the cases the query language started from.
const worktreeRunning = session({ id: '00000000-0000-4000-8000-0000000000d1', title: 'In a worktree and running', worktree: 'feature-x' });
const running = session({ id: '00000000-0000-4000-8000-0000000000d2', title: 'Running only' });
const gone = session({ id: '00000000-0000-4000-8000-0000000000d3', title: 'Its folder is gone', cwdExists: false });
const plain = session({ id: '00000000-0000-4000-8000-0000000000d4', title: 'Nothing on it' });
const everyone = [worktreeRunning, running, gone, plain];
const fixture = {
  sessions: everyone,
  openSessions: [worktreeRunning.id, running.id],
  history: { [worktreeRunning.id]: [], [running.id]: [] },
};

/** Boot, and start claude in both tabs, which come back cold. */
async function boot(app: App, page: Page): Promise<void> {
  await app.boot(fixture);
  await tabLabel(page, worktreeRunning.title).click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  await tabLabel(page, running.title).click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(2);
}

async function typed(page: Page, query: string): Promise<void> {
  await page.locator('#search').fill(query);
}

test('an OR across kinds of filter holds the sessions any side names', async ({ app, page }) => {
  await boot(app, page);
  await typed(page, 'is:worktree OR is:running OR is:gone');
  await expect.poll(() => sortedTitles(page)).toEqual(sorted(worktreeRunning, running, gone));
});

test('a - leaves out what it names', async ({ app, page }) => {
  await boot(app, page);
  await typed(page, '-is:worktree');
  await expect.poll(() => sortedTitles(page)).toEqual(sorted(running, gone, plain));
});

test('terms side by side bind tighter than OR', async ({ app, page }) => {
  await boot(app, page);
  await typed(page, '-is:worktree is:running OR is:gone');
  await expect.poll(() => sortedTitles(page)).toEqual(sorted(running, gone));
});

test('a pill on a query with an OR adds its term to every part, shows on, and a second press takes it out of every part', async ({ app, page }) => {
  await boot(app, page);
  await typed(page, 'is:running OR is:gone');
  await page.locator('#filter-toggle').click();
  await page.locator('#worktree-filter').click();
  await expect(page.locator('#search')).toHaveValue('is:running is:worktree OR is:gone is:worktree');
  await expect(page.locator('#worktree-filter')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => sortedTitles(page)).toEqual(sorted(worktreeRunning));
  await page.locator('#worktree-filter').click();
  await expect(page.locator('#search')).toHaveValue('is:running OR is:gone');
  await expect(page.locator('#worktree-filter')).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => sortedTitles(page)).toEqual(sorted(worktreeRunning, running, gone));
});

test('a term half typed keeps the list the last query that read drew', async ({ app, page }) => {
  await boot(app, page);
  await typed(page, 'is:gone');
  await expect.poll(() => sortedTitles(page)).toEqual(sorted(gone));
  await page.locator('#search').fill('is:gone OR is:worktre');
  await expect.poll(() => sortedTitles(page)).toEqual(sorted(gone));
  await page.locator('#search').fill('is:gone OR is:worktree');
  await expect.poll(() => sortedTitles(page)).toEqual(sorted(worktreeRunning, gone));
});

test('a term that does not read is underlined and named under the field, and the list dimmed, until it reads', async ({ app, page }) => {
  await boot(app, page);
  await typed(page, 'is:gone is:worktre');
  await expect(page.locator('#query-mirror .query-problem')).toHaveText(['is:worktre']);
  await expect(page.locator('#query-problems li')).toHaveText(['worktre is not a value of is:.']);
  await expect(page.locator('#search')).toHaveClass(/\bhas-problems\b/);
  await expect(page.locator('#sessions')).toHaveClass(/\bstale\b/);

  await page.locator('#search').fill('is:gone is:worktree');
  await expect(page.locator('#query-problems')).toBeHidden();
  await expect(page.locator('#query-mirror .query-problem')).toHaveCount(0);
  await expect(page.locator('#search')).not.toHaveClass(/\bhas-problems\b/);
  await expect(page.locator('#sessions')).not.toHaveClass(/\bstale\b/);
});

test('with the pills shut over a query that does not read, the list stays dimmed and the field says why', async ({ app, page }) => {
  await boot(app, page);
  await typed(page, 'is:worktre');
  await expect(page.locator('#filters-card')).toBeHidden();
  await expect(page.locator('#sessions')).toHaveClass(/\bstale\b/);
  await expect(page.locator('#query-problems')).toBeVisible();
  await expect(page.locator('#search')).toHaveClass(/\bhas-problems\b/);
});

test('a stored query that does not read shows nothing until it does', async ({ app, page }) => {
  await app.boot({ ...fixture, uiState: { ...defaultUi(), query: 'is:gone OR is:worktre' } });
  await expect.poll(() => sortedTitles(page)).toEqual([]);
  await page.locator('#search').fill('is:gone OR is:worktree');
  await expect.poll(() => sortedTitles(page)).toEqual(sorted(worktreeRunning, gone));
});

test("a query that asks what claude is doing follows claude's status as it changes", async ({ app, page }) => {
  await boot(app, page);
  await typed(page, 'status:waiting');
  await expect.poll(() => sortedTitles(page)).toEqual([]);
  expect(await app.emit('onSessionStatus', running.id, 'waiting', '', 'Notification')).toBe(1);
  await expect.poll(() => sortedTitles(page)).toEqual(sorted(running));
});
