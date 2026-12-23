import { HOME, PROJECT, session, settingsFileWith } from '../support/fixture';
import { expect, test } from '../support/harness';
import { tab } from '../support/window';
import { JOTTER } from './jotter';
import { STRIP, strip, stripEntry } from './strip';

// What a tab bar of a plugin's draws a tab with, read through the window API alone (`acme/strip`): the sessions held in the terminal area, each one's dot, marks, project and group as the app's own tab bar has them, and the strongest of them that asks for you (docs/plugins.md § The sessions held in the terminal area).

const OTHER = `${HOME}/projects/other`;
const running = session({ id: '00000000-0000-4000-8000-0000000000c1', title: 'Running one' });
const cold = session({ id: '00000000-0000-4000-8000-0000000000c2', title: 'Cold one', cwd: `${PROJECT}/.claude/worktrees/feature-x`, worktree: 'feature-x' });
const elsewhere = session({ id: '00000000-0000-4000-8000-0000000000c3', title: 'Elsewhere', cwd: OTHER, repoRoot: OTHER });
const unheld = session({ id: '00000000-0000-4000-8000-0000000000c4', title: 'Not held' });
const sessions = [running, cold, elsewhere, unheld];
const setup = {
  sessions,
  history: Object.fromEntries(sessions.map((s) => [s.id, []])),
  openSessions: [running.id, cold.id, elsewhere.id],
  runningSessions: [running.id],
  settings: settingsFileWith('settings.json', { runningSessionsAtLaunch: 'start' }),
  activeSession: running.id,
  projectOrder: [PROJECT, OTHER],
  projectNames: { [OTHER]: 'Elsewhere project' },
  groupState: { groups: [{ id: 'g-work', name: 'Work', repoRoot: PROJECT }], groupOf: { [cold.id]: 'g-work' } },
  pluginWindows: [STRIP],
};

test('the strip holds the sessions held in the terminal area, in their order, a running one apart from a cold one, and none that is not held', async ({ app, page }) => {
  await app.boot(setup);
  await expect(strip(page).locator('.acme-strip-label')).toHaveText([running.title, cold.title, elsewhere.title]);
  await expect(stripEntry(page, running.id)).toHaveAttribute('data-cold', 'false');
  await expect(stripEntry(page, cold.id)).toHaveAttribute('data-cold', 'true');
  await expect(stripEntry(page, unheld.id)).toHaveCount(0);
});

test("each entry reads its session's project, its group and its worktree, and the projects and groups as the app draws them", async ({ app, page }) => {
  await app.boot(setup);
  await expect(stripEntry(page, elsewhere.id)).toHaveAttribute('data-project', 'Elsewhere project');
  await expect(stripEntry(page, cold.id)).toHaveAttribute('data-group', 'g-work');
  await expect(stripEntry(page, running.id)).toHaveAttribute('data-group', 'null');
  await expect(stripEntry(page, cold.id)).toHaveAttribute('data-worktree', 'Linked git worktree: feature-x');
  await expect(strip(page)).toHaveAttribute('data-projects', `demo, Elsewhere project`);
  await expect(strip(page)).toHaveAttribute('data-groups', 'Work');
  await expect(stripEntry(page, running.id)).toHaveAttribute('data-project-gone', 'null');
});

test("a project whose folder is gone says why, in the words the app's tab bar and list use", async ({ app, page }) => {
  const gone = { ...elsewhere, repoRootExists: false, cwdExists: false };
  await app.boot({ ...setup, sessions: [running, cold, gone, unheld] });
  await expect(stripEntry(page, elsewhere.id)).toHaveAttribute('data-project-gone', `This project's folder is gone, so nothing in it can run: ${OTHER}`);
});

test("an entry's dot is the session's tab's dot, and follows a status as the tab's does", async ({ app, page }) => {
  await app.boot(setup);
  // One in the project on show, whose tab the bar draws.
  const tabDot = tab(page, cold.title).locator('.nudge');
  const entryDot = stripEntry(page, cold.id).locator('> span').first();
  expect(await app.emit('onSessionStatus', cold.id, 'waiting', '', 'Notification')).toBe(1);
  await expect(stripEntry(page, cold.id)).toHaveAttribute('data-status', 'waiting');
  await expect(tabDot).toHaveClass(/\bwaiting\b/);
  await expect(entryDot).toHaveAttribute('class', (await tabDot.getAttribute('class')) ?? '');
  await expect(strip(page)).toHaveAttribute('data-asking', 'waiting: is waiting for you');
});

test("a press on an entry's dot marks the session read, as a press on its tab's dot does", async ({ app, page }) => {
  await app.boot(setup);
  expect(await app.emit('onSessionStatus', elsewhere.id, 'ready', '', 'Stop')).toBe(1);
  await expect(stripEntry(page, elsewhere.id)).toHaveAttribute('data-read', 'false');
  await stripEntry(page, elsewhere.id).locator('> span').first().click();
  await expect(stripEntry(page, elsewhere.id)).toHaveAttribute('data-read', 'true');
});

test("an entry carries the marks its tab carries, the app's own and a plugin's", async ({ app, page }) => {
  await app.boot({ ...setup, pluginWindows: [STRIP, JOTTER], sessionData: { 'acme/jotter': { [cold.id]: { text: 'waiting on review' } } } });
  await expect(stripEntry(page, cold.id).locator('.tab-worktree')).toHaveAttribute('data-tooltip', 'Linked git worktree: feature-x');
  await expect(stripEntry(page, cold.id).locator('.acme--jotter--jot-badge')).toHaveAttribute('data-tooltip', 'Jotted on tab: waiting on review');
  await expect(tab(page, cold.title).locator('.acme--jotter--jot-badge')).toHaveAttribute('data-tooltip', 'Jotted on tab: waiting on review');
  await expect(stripEntry(page, running.id).locator('.tab-worktree')).toHaveCount(0);
  await expect(tab(page, running.title).locator('.tab-worktree')).toHaveCount(0);
});

test('an entry whose session carries no mark is told so, as its tab draws no cluster for it', async ({ app, page }) => {
  await app.boot(setup);
  await expect(stripEntry(page, cold.id).locator('.acme-strip-marks')).toBeVisible();
  await expect(stripEntry(page, running.id).locator('.acme-strip-marks')).toBeHidden();
  await expect(tab(page, running.title).locator('.tab-marks')).toHaveCount(0);
});

// A plugin holds sessions in the terminal area, cold, as a plugin's tabs would (docs/plugins.md § The sessions held in the terminal area).
test('a session a plugin holds is held in the terminal area, cold, and has a tab', async ({ app, page }) => {
  await page.addInitScript((id) => ((window as unknown as { acmeStripHold: string[] }).acmeStripHold = [id]), unheld.id);
  await app.boot(setup);
  await expect(stripEntry(page, unheld.id)).toHaveAttribute('data-cold', 'true');
  await expect(tab(page, unheld.title)).toHaveClass(/\bcold\b/);
  expect(await app.calls('startTerminal')).not.toContainEqual([expect.anything(), expect.objectContaining({ resumeSessionId: unheld.id })]);
});
