import type { Locator, Page } from '@playwright/test';
import { HOME, listsViews, session } from '../../../support/fixture';
import { expect, test, type App } from '../../../support/harness';
import { withLayout } from '../../layout/layout';

// What a session-view panel shows by its entry's `show`: a view of yours or of a plugin by its id, and what is wrong with the entry, said in its place.
const asking = session({ id: '00000000-0000-4000-8000-0000000000a1', title: 'Asks here' });
const quiet = session({ id: '00000000-0000-4000-8000-0000000000a4', title: 'Nothing to say' });
const OTHER = `${HOME}/projects/other`;
const asideHere = session({ id: '00000000-0000-4000-8000-0000000000a2', title: 'Set aside here' });
const askingThere = session({ id: '00000000-0000-4000-8000-0000000000a3', title: 'Asks over there', cwd: OTHER, repoRoot: OTHER });
const panel = (page: Page): Locator => page.locator('.session-view');
const titles = (scope: Locator): Promise<string[]> => scope.locator('.session .card-title').allTextContents();

async function boot(app: App, more: object = {}): Promise<void> {
  await app.boot({ sessions: [asking, quiet], statuses: { [asking.id]: 'waiting' }, history: { [asking.id]: [] }, ...more });
}

/** The layout with one `session-view` panel on the right, its entry's options `options`. */

const placing = (options: Record<string, unknown>): ReturnType<typeof withLayout> =>
  withLayout({
    version: 2,
    root: {
      id: 'window',
      columns: [
        { id: 'sidebar', size: '320px', panels: [{ id: 'sessions', type: 'sessions' }] },
        { id: 'claude', panels: [{ id: 'cli', type: 'claude' }] },
        { id: 'right', size: '360px', panels: [{ id: 'mine', type: 'session-view', options }] },
      ],
    },
  });
/** The layout with one `session-view` panel on the right, showing the view `show`. */
const showing = (show: string): ReturnType<typeof withLayout> => placing({ show });
const worktreesView = { id: 'worktrees', name: 'Worktrees', query: 'is:worktree', groupBy: 'none', sort: 'activity' };

test('a panel shows a view of yours by its id, one without sections as its rows under no heading', async ({ app, page }) => {
  await boot(app, { ...showing('worktrees'), sessions: [asking, { ...quiet, worktree: 'feature-x' }], yourViews: [{ name: 'worktrees.jsonc', json: worktreesView }] });
  await expect.poll(() => titles(panel(page))).toEqual([quiet.title]);
  await expect(panel(page).locator('.section-heading')).toHaveCount(0);
  await expect(page.locator('.panel-problems')).toBeHidden();
  // Titled by the view's name where the layout gives it no title of its own.
  await expect(page.locator('.panel-header .panel-title', { hasText: /^Worktrees$/ })).toHaveCount(1);
});

test('a panel floats what a view without sections floats first, as the session list does', async ({ app, page }) => {
  const floating = { id: 'quiet-first', name: 'Quiet first', query: '', groupBy: 'project', sort: 'activity', floats: 'is:worktree' };
  await boot(app, { ...showing('quiet-first'), sessions: [asking, { ...quiet, worktree: 'feature-x' }], yourViews: [{ name: 'quiet-first.jsonc', json: floating }] });
  await expect.poll(() => titles(panel(page))).toEqual([quiet.title, asking.title]);
});

test('a panel showing an id no view has is titled by the id', async ({ app, page }) => {
  await boot(app, showing('nothing-here'));
  await expect(page.locator('.panel-header .panel-title', { hasText: /^nothing-here$/ })).toHaveCount(1);
});

test('a panel shows a plugin’s view by its plugin’s name, titled by the view’s own name', async ({ app, page }) => {
  await boot(app, { ...showing('acme/tools/worktrees'), sessions: [asking, { ...quiet, worktree: 'feature-x' }], pluginViews: { 'acme/tools': [{ name: 'worktrees.jsonc', json: worktreesView }] } });
  await expect.poll(() => titles(panel(page))).toEqual([quiet.title]);
  await expect(page.locator('.panel-problems')).toBeHidden();
  await expect(page.locator('.panel-header .panel-title', { hasText: /^Worktrees$/ })).toHaveCount(1);
});

test('a panel showing a view of a plugin switched off says why', async ({ app, page }) => {
  await boot(app, { ...showing('acme/tools/worktrees'), pluginsOff: ['acme/tools'] });
  await expect(page.locator('.panel-problems')).toContainText('"acme/tools/worktrees" is a view of acme/tools, which is not in force: it is switched off in the settings.');
});

test('a panel showing an id no view has says so', async ({ app, page }) => {
  await boot(app, { ...showing('nothing-here'), yourViews: [{ name: 'worktrees.jsonc', json: worktreesView }] });
  await expect(page.locator('.panel-problems')).toContainText('No view has the id "nothing-here"');
});

for (const { options, problem } of [
  { options: {}, problem: 'One of show is required.' },
  { options: { show: 3 }, problem: 'show is not a string.' },
  { options: { show: 'everything', colour: 'red' }, problem: 'colour is not an option of the session-view type (it has: show).' },
]) {
  test(`a panel whose options say ${JSON.stringify(options)} names the mistake in its place and draws no rows`, async ({ app, page }) => {
    await boot(app, placing(options));
    await expect(page.locator('.panel-problems')).toContainText(problem);
    await expect(panel(page).locator('.session')).toHaveCount(0);
  });
}

for (const [name, reopen] of [
  ['its Reopen button', (row: Locator) => row.locator('.reopen-btn').click()],
  ['its menu\'s Reopen', async (row: Locator, page: Page) => {
    await row.locator('.session-kebab').click();
    await page.locator('.kebab-menu button.menu-row', { hasText: /^Reopen$/ }).click();
  }],
] as const) {
  test(`a finished session of another project reopened by ${name} on a panel's row shows its project and its tab`, async ({ app, page }) => {
    await boot(app, {
      ...placing({ show: 'acme/lists/done' }),
      pluginViews: listsViews(),
      sessions: [asking, asideHere, askingThere, quiet],
      activeProject: OTHER,
      openSessions: [askingThere.id],
      activeSession: askingThere.id,
      history: { [asking.id]: [], [askingThere.id]: [] },
      finished: { [asking.id]: Date.parse('2026-10-01T08:00:00.000Z') },
    });
    await reopen(panel(page).locator('.session', { hasText: asking.title }), page);
    await expect(page.locator('#tabbar .tab.active')).toContainText(asking.title);
    await expect(page.locator('#sessions .project > .section-heading .label')).toHaveText(['demo']);
  });
}
