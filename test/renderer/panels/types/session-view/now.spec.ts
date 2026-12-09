import type { Locator, Page } from '@playwright/test';
import { ticketsReport } from '../../../../tickets';
import { PROJECT, session, settingsFileWith } from '../../../support/fixture';
import { expect, test, type App } from '../../../support/harness';
import { OTHER, railItem, withLayout } from '../../layout/layout';
import { bundledViews } from '../../../support/views';

// The views the app shipped before its views became a plugin's, which these checks are about.
test.use({ appViews: { views: bundledViews() } });

// Now (docs/architecture/session-list.md § Now): the sessions that call you and what is in hand, in sections drawn as the session list's rows, in a panel of its own whose header switches between All projects and This project.

const asking = session({ id: '00000000-0000-4000-8000-0000000000a1', title: 'Asks here' });
const asideHere = session({ id: '00000000-0000-4000-8000-0000000000a2', title: 'Set aside here' });
const askingThere = session({ id: '00000000-0000-4000-8000-0000000000a3', title: 'Asks over there', cwd: OTHER, repoRoot: OTHER });
const quiet = session({ id: '00000000-0000-4000-8000-0000000000a4', title: 'Nothing to say' });

const layout = withLayout({
  version: 2,
  root: {
    id: 'window',
    columns: [
      { id: 'sidebar', size: '320px', panels: [{ id: 'sessions', type: 'sessions' }] },
      { id: 'claude', panels: [{ id: 'cli', type: 'claude' }] },
      { id: 'right', size: '360px', panels: [{ id: 'now', type: 'session-view', options: { show: 'now' } }] },
    ],
  },
});

const panel = (page: Page): Locator => page.locator('.session-view');
const header = (page: Page): Locator => page.locator('.panel-header', { hasText: 'Now' });
const section = (page: Page, name: string): Locator => panel(page).locator('.flat-section', { has: page.locator('.section-heading .label', { hasText: new RegExp(`^${name}$`) }) });
const headings = (page: Page): Promise<string[]> => panel(page).locator('.flat-section .section-heading .label').allTextContents();
const titles = (scope: Locator): Promise<string[]> => scope.locator('.session .card-title').allTextContents();
const view = (page: Page, label: string): Locator => header(page).locator(`.panel-view[aria-label="${label}"]`);

async function boot(app: App, more: object = {}): Promise<void> {
  await app.boot({
    ...layout,
    sessions: [asking, asideHere, askingThere, quiet],
    projectOrder: [PROJECT, OTHER],
    statuses: { [asking.id]: 'waiting', [askingThere.id]: 'waiting' },
    setAside: { [asideHere.id]: { due: null, at: 1 } },
    history: { [asking.id]: [] },
    ...more,
  });
}

test('opens on All projects: what asks for you under Needs you, counted in its header, and what is set aside under Not now, each row its states', async ({ app, page }) => {
  await boot(app);
  await expect(view(page, 'All projects')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => headings(page)).toEqual(['Running', 'Needs you', 'Not now']);
  await expect.poll(() => titles(section(page, 'Needs you'))).toEqual([asking.title, askingThere.title]);
  await expect.poll(() => titles(section(page, 'Not now'))).toEqual([asideHere.title]);
  await expect(section(page, 'Running').locator('.flat-note')).toHaveText('Nothing running.');
  await expect(header(page).locator('.panel-count')).toHaveText('2');
  // In All, a row's line under its title names its project, then its first state, where the sidebar's row says its time.
  await expect(section(page, 'Needs you').locator('.session', { hasText: asking.title }).locator('.meta-text')).toHaveText('demo · Waiting for you');
  await expect(section(page, 'Needs you').locator('.session', { hasText: askingThere.title }).locator('.meta-text')).toHaveText('other · Waiting for you');
  await expect(section(page, 'Not now').locator('.meta-text')).toHaveText('demo · Set aside, whenever');
});

test("a row's first state sits on the line under its title, beside its marks, as a row's time does elsewhere, with the rest under it", async ({ app, page }) => {
  await boot(app, { notes: { [asking.id]: 'Waiting on review' }, setAside: { [asideHere.id]: { due: null, at: 1 } } });
  const row = section(page, 'Needs you').locator('.session', { hasText: asking.title });
  // In All, led by its project.
  await expect(row.locator('.meta-text')).toHaveText('demo · Waiting for you');
  await expect(row.locator('.session-state-line')).toHaveCount(0);
  await expect(row.locator('.meta-sep')).toBeVisible();
  // As tall as the same session's row in the sidebar, whose line under its title says its time.
  const sidebarRow = page.locator('#sessions .session', { hasText: asking.title });
  expect(Math.round((await row.boundingBox())!.height)).toBe(Math.round((await sidebarRow.boundingBox())!.height));
});

test("a section's heading folds it and unfolds it, its count staying", async ({ app, page }) => {
  await boot(app);
  const needsYou = section(page, 'Needs you');
  const heading = needsYou.locator('.section-heading');
  await expect(needsYou.locator('.session')).toHaveCount(2);
  await heading.click();
  await expect(needsYou.locator('.session')).toHaveCount(0);
  await expect(heading.locator('.heading-count')).toHaveText('2');
  await expect(heading).toHaveAttribute('aria-expanded', 'false');
  await heading.click();
  await expect(needsYou.locator('.session')).toHaveCount(2);
  await expect(heading).toHaveAttribute('aria-expanded', 'true');
});

// Its rows open their session whatever the sidebar's list is selecting, so there is nothing to select here.
test("a section's heading has no menu, as the sidebar's has for selecting", async ({ app, page }) => {
  await boot(app);
  await expect(section(page, 'Needs you').locator('.section-heading')).toBeVisible();
  await expect(page.locator('.section-kebab')).toHaveCount(0);
});

test("a row shows its PR, note and menu, and not the pin, the set-aside mark or the siblings mark, which the sidebar's row shows", async ({ app, page }) => {
  const marked = session({ id: asideHere.id, title: asideHere.title, isSibling: true, siblingIds: ['00000000-0000-4000-8000-0000000000b9'] });
  await boot(app, { sessions: [asking, marked, askingThere, quiet], notes: { [asideHere.id]: 'A note' }, pluginLinks: [ticketsReport({ [asideHere.id]: [{ n: 7 }] })] });
  const row = section(page, 'Not now').locator('.session');
  const sidebarRow = page.locator('#sessions .session', { hasText: asideHere.title });
  for (const mark of ['.ticket-badge', '.note-badge', '.session-kebab']) await expect(row.locator(mark).first()).toBeVisible();
  for (const mark of ['.pin', '.set-aside-badge', '.sibling-badge']) {
    await expect(sidebarRow.locator(mark).first()).toBeVisible();
    await expect(row.locator(mark).first()).toBeHidden();
  }
});

test("This project shows the project on show, and other projects' sessions that ask for you under Elsewhere, compact and uncounted", async ({ app, page }) => {
  await boot(app);
  await view(page, 'This project').click();
  await expect.poll(() => headings(page)).toEqual(['Running', 'Needs you', 'Elsewhere', 'Not now']);
  await expect.poll(() => titles(section(page, 'Needs you'))).toEqual([asking.title]);
  const elsewhere = section(page, 'Elsewhere').locator('.session');
  await expect(elsewhere).toHaveCount(1);
  await expect(elsewhere.locator('.card-title')).toHaveText(askingThere.title);
  await expect(elsewhere.locator('.meta-text')).toHaveText('other');
  await expect(elsewhere.locator('.session-state-line')).toHaveCount(0);
  await expect(header(page).locator('.panel-count')).toHaveText('1');
});

test('Elsewhere stands in This project with nothing in it, saying so', async ({ app, page }) => {
  await boot(app, { statuses: { [asking.id]: 'waiting' } });
  await view(page, 'This project').click();
  await expect(section(page, 'Elsewhere').locator('.flat-note')).toHaveText('Nothing elsewhere.');
});

test('This project with no project on show says so in every section and counts nothing', async ({ app, page }) => {
  await boot(app, { activeProject: null });
  await view(page, 'This project').click();
  await expect.poll(() => headings(page)).toEqual(['Running', 'Needs you', 'Not now']);
  await expect(panel(page).locator('.flat-note')).toHaveText(['No project selected.', 'No project selected.', 'No project selected.']);
  await expect(panel(page).locator('.session')).toHaveCount(0);
  await expect(header(page).locator('.panel-count')).toHaveText('0');
});

test('folded away, it draws no rows but keeps its count on its rail icon, following what asks for you', async ({ app, page }) => {
  const folded = withLayout(
    {
      version: 2,
      root: {
        id: 'window',
        columns: [
          { id: 'sidebar', size: '320px', panels: [{ id: 'sessions', type: 'sessions' }] },
          { id: 'claude', panels: [{ id: 'cli', type: 'claude' }] },
          { id: 'right', size: '360px', collapsible: true, panels: [{ id: 'now', type: 'session-view', options: { show: 'now' } }] },
        ],
      },
    },
    { right: { folded: true, active: 'now' } },
  );
  await boot(app, { layout: folded.layout });
  const count = railItem(page, /^Now/).locator('.rail-count');
  await expect(count).toHaveText('2');
  await expect(panel(page).locator('.session')).toHaveCount(0);
  await app.emit('onSessionStatus', askingThere.id, 'busy', '', 'UserPromptSubmit');
  await expect(count).toHaveText('1');
});

test('a press on a row opens its session, whose row then wears the edge of a session with a tab, and its header has no Refresh', async ({ app, page }) => {
  await boot(app);
  const row = panel(page).locator('.session', { hasText: asking.title });
  await expect(row).not.toHaveClass(/\bopen\b/);
  await row.click();
  await expect(page.locator('#tabbar .tab', { hasText: asking.title })).toHaveCount(1);
  await expect(panel(page).locator('.session', { hasText: asking.title })).toHaveClass(/\bopen\b/);
  await expect(header(page).getByRole('button', { name: 'Refresh' })).toHaveCount(0);
});

for (const [name, more] of [
  ['with its tab open', { openSessions: [asking.id, askingThere.id] }],
  ['with no tab', { openSessions: [askingThere.id] }],
] as const) {
  test(`a press on a row of another project than the one on show, ${name}, shows its project, its tab and its row`, async ({ app, page }) => {
    await boot(app, { activeProject: OTHER, activeSession: askingThere.id, history: { [asking.id]: [], [askingThere.id]: [] }, ...more });
    await expect(page.locator('#tabbar .tab.active')).toHaveText(new RegExp(askingThere.title));
    await panel(page).locator('.session', { hasText: asking.title }).click();
    await expect(page.locator('#tabbar .tab.active')).toHaveText(new RegExp(asking.title));
    await expect(page.locator('#sessions .project > .section-heading .label')).toHaveText(['demo']);
    await expect(page.locator('#sessions .session.active-session')).toHaveText(new RegExp(asking.title));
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
      ...placing({ show: 'finished' }),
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
const pinnedView = { id: 'pinned', name: 'Pinned', query: 'is:pinned', groupBy: 'none', sort: 'activity' };

test('a panel shows a view of yours by its id, one without sections as its rows under no heading', async ({ app, page }) => {
  await boot(app, { ...showing('pinned'), sessions: [asking, asideHere, askingThere, quiet], pinned: [quiet.id], yourViews: [{ name: 'pinned.jsonc', json: pinnedView }] });
  await expect.poll(() => titles(panel(page))).toEqual([quiet.title]);
  await expect(panel(page).locator('.section-heading')).toHaveCount(0);
  await expect(page.locator('.panel-problems')).toBeHidden();
  // Titled by the view's name where the layout gives it no title of its own, not as Now.
  await expect(page.locator('.panel-header .panel-title', { hasText: /^Pinned$/ })).toHaveCount(1);
});

test('a panel showing an id no view has is titled by the id', async ({ app, page }) => {
  await boot(app, showing('nothing-here'));
  await expect(page.locator('.panel-header .panel-title', { hasText: /^nothing-here$/ })).toHaveCount(1);
});

test('a panel shows a plugin’s view by its plugin’s name, titled by the view’s own name', async ({ app, page }) => {
  await boot(app, { ...showing('acme/tools/pinned'), sessions: [asking, quiet], pinned: [quiet.id], pluginViews: { 'acme/tools': [{ name: 'pinned.jsonc', json: pinnedView }] } });
  await expect.poll(() => titles(panel(page))).toEqual([quiet.title]);
  await expect(page.locator('.panel-problems')).toBeHidden();
  await expect(page.locator('.panel-header .panel-title', { hasText: /^Pinned$/ })).toHaveCount(1);
});

test('a panel showing a view of a plugin switched off says why', async ({ app, page }) => {
  await boot(app, { ...showing('acme/tools/pinned'), pluginsOff: ['acme/tools'] });
  await expect(page.locator('.panel-problems')).toContainText('"acme/tools/pinned" is a view of acme/tools, which is not in force: it is switched off in the settings.');
});

test('a panel showing an id no view has says so', async ({ app, page }) => {
  await boot(app, { ...showing('nothing-here'), yourViews: [{ name: 'pinned.jsonc', json: pinnedView }] });
  await expect(page.locator('.panel-problems')).toContainText('No view has the id "nothing-here"');
});

for (const { options, problem } of [
  { options: {}, problem: 'One of show is required.' },
  { options: { show: 3 }, problem: 'show is not a string.' },
  { options: { show: 'now', colour: 'red' }, problem: 'colour is not an option of the session-view type (it has: show).' },
]) {
  test(`a panel whose options say ${JSON.stringify(options)} names the mistake in its place and draws no rows`, async ({ app, page }) => {
    await boot(app, placing(options));
    await expect(page.locator('.panel-problems')).toContainText(problem);
    await expect(panel(page).locator('.session')).toHaveCount(0);
  });
}

test('a section changed to ask what a plugin tells of a link says on its heading why it cannot answer while the plugin cannot tell', async ({ app, page }) => {
  const linked = session({ id: '00000000-0000-4000-8000-0000000000a5', title: 'Names a ticket' });
  await boot(app, {
    sessions: [asking, asideHere, askingThere, quiet, linked],
    settings: settingsFileWith('settings.json', { views: { now: { sections: { running: { query: 'project:current ticket.state:done' } } } } }),
    pluginLinks: [ticketsReport({ [linked.id]: [{ n: 1 }] }, 'The tracker did not answer')],
  });
  await expect(section(page, 'Running').locator('.flat-note')).toHaveText('The tracker did not answer');
  await expect(section(page, 'Needs you').locator('.flat-note')).toBeHidden();
});
