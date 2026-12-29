import type { TerminalLaunch } from '../../../../../../src/shared/types';
import { PROJECT, session } from '../../../../support/fixture';
import { expect, test, type App } from '../../../../support/harness';
import { group, groupHeading, row, tab, tabs, titlesIn } from '../../../../support/window';
import { shelfKeeps, shelvedOn } from '../../../../plugins/shelves';
import { onStandIns } from '../../../../plugins/stand-ins';

// The ways the session list starts a session other than a row's own click (docs/architecture/claude.md § Tab lifecycle): a sibling from the siblings menu, a fork from a row's options, a session in a new worktree from the project's "+", and either from a group's.
const parent = session({ id: '00000000-0000-4000-8000-0000000000a1', title: 'The parent', isSibling: true, siblingIds: ['00000000-0000-4000-8000-0000000000a2'] });
const sibling = session({ id: '00000000-0000-4000-8000-0000000000a2', title: 'Its sibling', isSibling: true, siblingIds: [parent.id], lastActivity: '2026-09-30T07:00:00.000Z' });
const fixture = {
  sessions: [parent, sibling],
  history: { [parent.id]: [], [sibling.id]: [] },
  ...onStandIns({ shelves: [{ id: 'g-work', name: 'Work', project: PROJECT }], on: { [parent.id]: 'g-work' } }),
};

/** Every claude the window started: the folder, and how. */
const launches = async (app: App): Promise<[string, TerminalLaunch][]> => (await app.calls('startTerminal')) as [string, TerminalLaunch][];

test("the siblings menu goes to a sibling: its tab opens, resumed, on show", async ({ app, page }) => {
  await app.boot(fixture);
  await row(page, parent.title).locator('.sibling-badge').click();
  await page.locator('.kebab-menu button', { hasText: sibling.title }).click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  const [[, launch]] = await launches(app);
  expect(launch.resumeSessionId).toBe(sibling.id);
  await expect(tab(page, sibling.title)).toHaveClass(/\bactive\b/);
});

test("a fork from a row's options starts a copy of it under a new id, named as asked, in its parent's group", async ({ app, page }) => {
  await app.boot(fixture);
  await row(page, parent.title).locator('.session-kebab').click();
  await page.locator('.kebab-menu button', { hasText: 'Fork this session' }).click();
  await expect(page.locator('#rename-input')).toHaveValue(parent.title);
  await page.locator('#rename-input').fill('The fork');
  await page.locator('#rename-ok').click();

  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  const [[cwd, launch]] = await launches(app);
  expect(cwd).toBe(PROJECT);
  expect(launch).toMatchObject({ resumeSessionId: parent.id, fork: true, name: 'The fork' });
  expect(launch.sessionId).toMatch(/^[0-9a-f-]{36}$/);
  expect(launch.sessionId).not.toBe(parent.id);
  await expect(tab(page, 'The fork')).toHaveClass(/\bactive\b/);
  await expect(titlesIn(group(page, 'Work')).filter({ hasText: 'The fork' })).toHaveCount(1);
});

test("a fork of a session claude has not named offers no name, and starts without one", async ({ app, page }) => {
  const unnamed = session({ id: '00000000-0000-4000-8000-0000000000a3', title: '', firstMessage: 'why is the build slow?' });
  await app.boot({ ...fixture, sessions: [unnamed], history: { [unnamed.id]: [] } });
  await row(page, unnamed.firstMessage).locator('.session-kebab').click();
  await page.locator('.kebab-menu button', { hasText: 'Fork this session' }).click();
  await expect(page.locator('#rename-input')).toHaveValue('');
  await page.locator('#rename-ok').click();

  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  const [[, launch]] = await launches(app);
  expect(launch).toMatchObject({ resumeSessionId: unnamed.id, fork: true });
  expect(launch.name).toBeUndefined();
  // A fork carries its parent's conversation, and so its first prompt.
  await expect(tab(page, unnamed.firstMessage)).toHaveClass(/\bactive\b/);
});

test("a new worktree session from the project's \"+\" starts claude in a fresh worktree, named by claude when left blank", async ({ app, page }) => {
  await app.boot(fixture);
  await page.locator('#sessions .project .project-add-caret').click();
  await page.locator('.kebab-menu button', { hasText: 'New worktree session…' }).click();
  await expect(page.locator('#rename-overlay')).toBeVisible();
  await page.locator('#rename-ok').click();

  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  const [[cwd, launch]] = await launches(app);
  expect(cwd).toBe(PROJECT);
  expect(launch.worktree).toBe('');
  expect(launch.sessionId).toMatch(/^[0-9a-f-]{36}$/);
  expect(launch.resumeSessionId).toBeUndefined();
  await expect(tabs(page).and(page.locator('.active'))).toHaveCount(1);
});

test("a group's \"+\" starts a new session in the project's folder, filed in that group", async ({ app, page }) => {
  await app.boot(fixture);
  await groupHeading(page, 'Work').locator('.group-add').click();

  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  const [[cwd, launch]] = await launches(app);
  expect(cwd).toBe(PROJECT);
  expect(launch.resumeSessionId).toBeUndefined();
  expect(await shelfKeeps(app)).toEqual([shelvedOn(launch.sessionId, 'g-work')]);
  await expect(titlesIn(group(page, 'Work'))).toHaveCount(2);
});

test("a group's caret starts a new worktree session filed in that group", async ({ app, page }) => {
  await app.boot(fixture);
  await groupHeading(page, 'Work').locator('.group-add-caret').click();
  await page.locator('.kebab-menu button', { hasText: 'New worktree session…' }).click();
  await expect(page.locator('#rename-overlay')).toBeVisible();
  await page.locator('#rename-ok').click();

  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  const [[cwd, launch]] = await launches(app);
  expect(cwd).toBe(PROJECT);
  expect(launch.worktree).toBe('');
  expect(await shelfKeeps(app)).toEqual([shelvedOn(launch.sessionId, 'g-work')]);
  await expect(titlesIn(group(page, 'Work'))).toHaveCount(2);
});
