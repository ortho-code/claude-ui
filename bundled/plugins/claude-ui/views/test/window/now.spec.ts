import type { Locator, Page } from '@playwright/test';
import type { PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';
import { expect, markerPlugin, OTHER, PROJECT, railItem, session, settingsFileWith, test, withLayout, type ExperimentalApp, type ExperimentalBoot } from '@ortho-code/claude-ui-plugin-kit/window/experimental';
import { PINS, readWithTasks, SET_ASIDE, setAsideWhenever, TASK, tasksSaid } from '../tasks';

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
      { id: 'right', size: '360px', panels: [{ id: 'now', type: 'session-view', options: { show: 'claude-ui/views/now' } }] },
    ],
  },
});

const panel = (page: Page): Locator => page.locator('.session-view');
const header = (page: Page): Locator => page.locator('.panel-header', { hasText: 'Now' });
const section = (page: Page, name: string): Locator => panel(page).locator('.flat-section', { has: page.locator('.section-heading .label', { hasText: new RegExp(`^${name}$`) }) });
const headings = (page: Page): Promise<string[]> => panel(page).locator('.flat-section .section-heading .label').allTextContents();
const titles = (scope: Locator): Promise<string[]> => scope.locator('.session .card-title').allTextContents();
const view = (page: Page, label: string): Locator => header(page).locator(`.panel-view[aria-label="${label}"]`);

let views: PluginRead;
let tasks: PluginRead;
let pins: PluginRead;
let setAside: PluginRead;
let marker: PluginRead;
test.beforeAll(async () => {
  ({ views, tasks, pins, setAside } = await readWithTasks());
  marker = await markerPlugin();
});

/** Booted with the kit's stand-in marker too, marking `id` with `text`. */
const markedBy = (id: string, text: string): Partial<ExperimentalBoot> => ({ plugins: [views, tasks, pins, setAside, marker], sessionData: { 'acme/marker': { [id]: { text } } } });

/** Booted with `asideHere` set aside, whenever, beside what `more` keeps. */
async function boot(app: ExperimentalApp, { sessionData, ...more }: Partial<ExperimentalBoot> = {}): Promise<void> {
  await app.boot({
    plugins: [views, tasks, pins, setAside],
    ...layout,
    sessions: [asking, asideHere, askingThere, quiet],
    projectOrder: [PROJECT, OTHER],
    statuses: { [asking.id]: 'waiting', [askingThere.id]: 'waiting' },
    history: { [asking.id]: [] },
    sessionData: { ...setAsideWhenever(1, asideHere.id), ...sessionData },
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

test('with the set-aside plugin switched off, Now still reads and draws, Not now saying why it holds no session set aside, and no bookmark shows', async ({ app, page }) => {
  await app.boot({ plugins: [views, tasks, pins], pluginsOff: [SET_ASIDE], ...layout, sessions: [asking, asideHere], statuses: { [asking.id]: 'waiting' }, sessionData: setAsideWhenever(1, asideHere.id), history: { [asking.id]: [] } });
  await expect.poll(() => headings(page)).toEqual(['Running', 'Needs you', 'Not now']);
  await expect.poll(() => titles(section(page, 'Needs you'))).toEqual([asking.title]);
  await expect(section(page, 'Not now').locator('.flat-note')).toHaveText('is:claude-ui/set-aside/set-aside holds of no session: it belongs to claude-ui/set-aside, which is not in use: it is switched off in the settings.');
  await expect(page.locator('#sessions .session', { hasText: asideHere.title })).toBeVisible();
  await expect(page.locator('.claude-ui--set-aside--set-aside-badge')).toHaveCount(0);
});

test('with the pins plugin switched off, Now still reads and draws, its sections as with it in force', async ({ app, page }) => {
  await app.boot({ plugins: [views, tasks, setAside], pluginsOff: [PINS], ...layout, sessions: [asking, asideHere], statuses: { [asking.id]: 'waiting' }, sessionData: setAsideWhenever(1, asideHere.id), history: { [asking.id]: [] } });
  await expect.poll(() => headings(page)).toEqual(['Running', 'Needs you', 'Not now']);
  await expect.poll(() => titles(section(page, 'Needs you'))).toEqual([asking.title]);
  await expect.poll(() => titles(section(page, 'Not now'))).toEqual([asideHere.title]);
});

test("a row's first state sits on the line under its title, beside its marks, as a row's time does elsewhere, with the rest under it", async ({ app, page }) => {
  await boot(app, markedBy(asking.id, 'Waiting on review'));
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

test("a row shows its PR, a plugin's mark and its menu, and not the pins plugin's star, the set-aside mark or the siblings mark, which the sidebar's row shows", async ({ app, page }) => {
  const marked = session({ id: asideHere.id, title: asideHere.title, isSibling: true, siblingIds: ['00000000-0000-4000-8000-0000000000b9'] });
  await boot(app, { sessions: [asking, marked, askingThere, quiet], ...markedBy(asideHere.id, 'A note'), runs: { [tasks.name]: tasksSaid({ [asideHere.id]: [{ n: 7 }] }) } });
  const row = section(page, 'Not now').locator('.session');
  const sidebarRow = page.locator('#sessions .session', { hasText: asideHere.title });
  for (const mark of ['.acme--tasks--task-badge', '.acme--marker--mark-badge', '.session-kebab']) await expect(row.locator(mark).first()).toBeVisible();
  for (const mark of ['.claude-ui--pins--pin-badge', '.claude-ui--set-aside--set-aside-badge', '.sibling-badge']) {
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
          { id: 'right', size: '360px', collapsible: true, panels: [{ id: 'now', type: 'session-view', options: { show: 'claude-ui/views/now' } }] },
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
    await boot(app, { activeProject: OTHER, activeSession: askingThere.id, history: { [asking.id]: [], [askingThere.id]: [] }, openSessions: [...more.openSessions] });
    await expect(page.locator('#tabbar .tab.active')).toHaveText(new RegExp(askingThere.title));
    await panel(page).locator('.session', { hasText: asking.title }).click();
    await expect(page.locator('#tabbar .tab.active')).toHaveText(new RegExp(asking.title));
    await expect(page.locator('#sessions .project > .section-heading .label')).toHaveText(['demo']);
    await expect(page.locator('#sessions .session.active-session')).toHaveText(new RegExp(asking.title));
  });
}



test('a section changed to ask what a plugin tells of a link says on its heading why it cannot answer while the plugin cannot tell', async ({ app, page }) => {
  const linked = session({ id: '00000000-0000-4000-8000-0000000000a5', title: 'Names a task' });
  await boot(app, {
    sessions: [asking, asideHere, askingThere, quiet, linked],
    settings: settingsFileWith('settings.json', { views: { 'claude-ui/views/now': { sections: { running: { query: `project:current ${TASK}.state:done` } } } } }),
    runs: { [tasks.name]: tasksSaid({ [linked.id]: [{ n: 1 }] }, 'The tracker did not answer') },
  });
  await expect(section(page, 'Running').locator('.flat-note')).toHaveText('The tracker did not answer');
  await expect(section(page, 'Needs you').locator('.flat-note')).toBeHidden();
});

test('a panel naming Now by the id the app gave it shows it, titled Now, and says the id it has now', async ({ app, page }) => {
  const bare = withLayout({
    version: 2,
    root: { id: 'window', columns: [{ id: 'sidebar', size: '320px', panels: [{ id: 'sessions', type: 'sessions' }] }, { id: 'claude', panels: [{ id: 'cli', type: 'claude' }] }, { id: 'right', size: '360px', panels: [{ id: 'now', type: 'session-view', options: { show: 'now' } }] }] },
  });
  await boot(app, { layout: bare.layout });
  await expect.poll(() => headings(page)).toEqual(['Running', 'Needs you', 'Not now']);
  await expect(page.getByText('show names "now" by the id the app gave it, which still works but is going: name it "claude-ui/views/now" in the layout.')).toBeVisible();
  await expect(page.locator('.panel-header .panel-title', { hasText: /^Now$/ })).toHaveCount(1);
});
