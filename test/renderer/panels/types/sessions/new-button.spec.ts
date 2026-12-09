import type { TerminalLaunch } from '../../../../../src/shared/types';
import { DIMMED, HOME, PROJECT, session, startingOn } from '../../../support/fixture';
import { type App, expect, test } from '../../../support/harness';
import { menuItem, pickView } from '../../../support/window';

// + New in the session list's header starts a session in the project on show, whatever the view, and its ▾ offers the ways to start one there and another folder; in All it asks for a folder (docs/architecture/session-list.md § Starting a session).
const OTHER = `${HOME}/projects/other`;

/** Every claude the window started: the folder, and how. */
const launches = async (app: App): Promise<[string, TerminalLaunch][]> => (await app.calls('startTerminal')) as [string, TerminalLaunch][];

const newButton = '#new-session';
const newCaret = '#new-session-caret';

test('+ New starts a session in the project on show, in a view with no project heading, without asking for a folder', async ({ app, page }) => {
  await app.boot({ ...startingOn('open'), pickFolder: OTHER });
  await pickView(page, 'Flat');
  await expect(page.locator('#sessions .project')).toHaveCount(0);
  await page.locator(newButton).click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  const [[cwd, launch]] = await launches(app);
  expect(cwd).toBe(PROJECT);
  expect(launch.worktree).toBeUndefined();
  expect(await app.calls('pickFolder')).toEqual([]);
});

test("+ New's ▾ starts a session in a new worktree of the project on show", async ({ app, page }) => {
  await app.boot(startingOn('open'));
  await pickView(page, 'Flat');
  await page.locator(newCaret).click();
  await menuItem(page, 'New worktree session…').click();
  await page.locator('#rename-ok').click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  const [[cwd, launch]] = await launches(app);
  expect(cwd).toBe(PROJECT);
  expect(launch.worktree).toBe('');
});

test("+ New's ▾ starts a session in another folder, asked for", async ({ app, page }) => {
  await app.boot({ ...startingOn('open'), pickFolder: OTHER });
  await page.locator(newCaret).click();
  await menuItem(page, 'In another folder…').click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  const [[cwd]] = await launches(app);
  expect(cwd).toBe(OTHER);
  expect(await app.calls('pickFolder')).toHaveLength(1);
});

test("+ New's ▾ says a worktree needs a git repository, in a project on show that is none", async ({ app, page }) => {
  const plain = session({ isRepo: false });
  await app.boot({ ...startingOn('open'), sessions: [plain], history: { [plain.id]: [] }, settings: DIMMED });
  await pickView(page, 'Flat');
  await page.locator(newCaret).click();
  await expect(menuItem(page, 'New worktree session…')).toHaveAttribute('data-tooltip', 'Not a git repository');
  await expect(menuItem(page, 'New session')).not.toHaveAttribute('data-tooltip');
});

test('+ New in a project on show whose folder is gone says why, and its ▾ still offers another folder', async ({ app, page }) => {
  const gone = session({ repoRootExists: false, cwdExists: false });
  await app.boot({ sessions: [gone], history: { [gone.id]: [] }, pickFolder: OTHER });
  await expect(page.locator(newButton)).toHaveAttribute('aria-disabled', 'true');
  await expect(page.locator(newButton)).toHaveAttribute('data-tooltip', `This project's folder is gone, so nothing in it can run: ${PROJECT}`);
  await page.locator(newCaret).click();
  await menuItem(page, 'In another folder…').click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  const [[cwd]] = await launches(app);
  expect(cwd).toBe(OTHER);
});

test('+ New in All asks for a folder, and its ▾ offers only another folder', async ({ app, page }) => {
  await app.boot({ activeProject: null, pickFolder: OTHER });
  await expect(page.locator(newButton)).toHaveAttribute('data-tooltip', 'New session in a folder…');
  await page.locator(newCaret).click();
  await expect(page.locator('.kebab-menu button.menu-row')).toHaveText(['In another folder…']);
  await page.keyboard.press('Escape');
  await page.locator(newButton).click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  const [[cwd]] = await launches(app);
  expect(cwd).toBe(OTHER);
});

test("+ New's tooltip names the project on show", async ({ app, page }) => {
  await app.boot();
  await expect(page.locator(newButton)).toHaveAttribute('data-tooltip', 'New session in demo');
});
