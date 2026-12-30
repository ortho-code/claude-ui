import type { Page } from '@playwright/test';
import type { PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';
import { arranged, DIMMED, expect, group, menuItem, pickView, PROJECT, row, session, shelvesPlugin, startingOn, tab, test, titlesIn, toastButton, type TerminalLaunch } from '@ortho-code/claude-ui-plugin-kit/window/experimental';
import { CHILD_MARK, PARENTS, parentKeeps, readParents, work } from './parents';

// A piece of work: a parent, the session it hangs from, and its children, which sit in its group (docs/architecture/session-list.md § Parents).
const research = session({ id: '00000000-0000-4000-8000-0000000000f1', title: 'Research' });
const plan = session({ id: '00000000-0000-4000-8000-0000000000f2', title: 'Plan' });
const loose = session({ id: '00000000-0000-4000-8000-0000000000f3', title: 'Loose' });
const pieces = work([research.id], { [plan.id]: research.id });
/** The sessions on the shelves `on` names, the kit's stand-in for a grouping, with Plan under Research. */
const shelved = (on: Record<string, string>): ReturnType<typeof arranged> => {
  const shelves = arranged({ shelves: [{ id: 'work', name: 'Work', project: PROJECT }, { id: 'other', name: 'Other', project: PROJECT }], on });
  return { ...shelves, sessionData: { ...shelves.sessionData, ...pieces } };
};
const fixture = {
  sessions: [research, plan, loose],
  history: { [research.id]: [], [plan.id]: [], [loose.id]: [] },
  openSessions: [research.id],
  ...shelved({ [research.id]: 'work', [plan.id]: 'work' }),
};
let plugins: PluginRead[];
test.beforeAll(async () => {
  plugins = [await readParents(), await shelvesPlugin()];
});

const openMenu = (page: Page, title: string): Promise<void> => row(page, title).locator('.session-kebab').click();

test('a parent wears the hub on its row and its tab, saying how many sessions are under it', async ({ app, page }) => {
  await app.boot({ plugins, ...fixture });
  await expect(row(page, research.title).locator('.parent-mark')).toBeVisible();
  await expect(row(page, research.title).locator('.parent-mark')).toHaveAttribute('aria-label', 'Parent of 1 session');
  await expect(tab(page, research.title).locator('.tab-parent')).toBeVisible();
  await expect(row(page, plan.title).locator('.parent-mark')).toBeHidden();
  // A child's tab says so too.
  await row(page, plan.title).click();
  await expect(tab(page, plan.title).locator(CHILD_MARK)).toHaveAttribute('aria-label', `Under "${research.title}"`);
});

test('Make parent puts the hub on the row; a child cannot be made one', async ({ app, page }) => {
  // Every item listed, so the one a child cannot take shows, dimmed with why.
  await app.boot({ plugins, ...fixture, settings: DIMMED });
  await openMenu(page, loose.title);
  await menuItem(page, 'Make parent').click();
  await expect.poll(() => parentKeeps(app)).toEqual([[PARENTS, loose.id, { parent: true }]]);
  await expect(row(page, loose.title).locator('.parent-mark')).toBeVisible();

  await openMenu(page, plan.title);
  await expect(menuItem(page, 'Make parent')).toHaveClass(/\bunavailable\b/);
});

test("Attach to a parent moves the session into the parent's group as its child", async ({ app, page }) => {
  await app.boot({ plugins, ...fixture });
  await openMenu(page, loose.title);
  await menuItem(page, 'Attach to a parent').hover();
  await page.locator('.kebab-menu.submenu button', { hasText: research.title }).click();
  await expect.poll(() => parentKeeps(app)).toEqual([[PARENTS, loose.id, { of: research.id }]]);
  await expect(titlesIn(group(page, 'Work'))).toHaveText([research.title, plan.title, loose.title]);
  await openMenu(page, loose.title);
  await expect(menuItem(page, 'Detach from parent')).toBeVisible();
});

test("a child is drawn in its parent's group whatever its own group says, and goes back to its own once detached", async ({ app, page }) => {
  await app.boot({ plugins, ...fixture, ...shelved({ [research.id]: 'work', [plan.id]: 'other' }) });
  await expect(titlesIn(group(page, 'Work'))).toContainText([plan.title]);
  await openMenu(page, plan.title);
  await menuItem(page, 'Detach from parent').click();
  await expect(titlesIn(group(page, 'Other'))).toContainText([plan.title]);
});

test("removing a parent with children detaches them, and the toast's Undo makes it their parent again", async ({ app, page }) => {
  await app.boot({ plugins, ...fixture });
  await openMenu(page, research.title);
  await menuItem(page, 'Remove as parent').click();
  await expect(page.locator('#toast')).toContainText(`"${research.title}" is no longer a parent; 1 session detached`);
  await expect(row(page, research.title).locator('.parent-mark')).toBeHidden();

  await toastButton(page, 'Undo').click();
  await expect.poll(async () => (await parentKeeps(app)).slice(2)).toEqual([
    [PARENTS, research.id, { parent: true }],
    [PARENTS, plan.id, { of: research.id }],
  ]);
  await expect(row(page, research.title).locator('.parent-mark')).toHaveAttribute('aria-label', 'Parent of 1 session');
});

test('Unfinished puts a parent first in its group with its children indented under it, and its hub folds them', async ({ app, page }) => {
  // Plan, the child, was worked on last, so without nesting it would come first.
  const later = session({ id: plan.id, title: plan.title, lastActivity: '2026-12-02T10:00:00.000Z' });
  await app.boot({ plugins, ...fixture, sessions: [research, later, loose] });
  await expect(titlesIn(group(page, 'Work'))).toHaveText([research.title, plan.title]);
  await expect(row(page, plan.title)).toHaveClass(/\bchild\b/);
  await expect(row(page, research.title)).not.toHaveClass(/\bchild\b/);
  await expect(row(page, research.title).locator('.parent-mark .badge-text')).toHaveText('1');

  await row(page, research.title).locator('.parent-mark').click();
  await expect(row(page, plan.title)).toBeHidden();
  await expect.poll(async () => (await app.saved())?.collapsedParents).toEqual([research.id]);
  // The hub's press is its own: it folds, and opens no tab.
  expect(await app.calls('startTerminal')).toEqual([]);
  await row(page, research.title).locator('.parent-mark').click();
  await expect(row(page, plan.title)).toBeVisible();
});

test('a flat view nests nothing: the child is a row of its own, wherever it sorts', async ({ app, page }) => {
  await app.boot({ plugins, ...fixture, ...startingOn('open') });
  await expect(row(page, plan.title)).toHaveClass(/\bchild\b/);
  await pickView(page, 'Flat');
  await expect(row(page, plan.title)).not.toHaveClass(/\bchild\b/);
  // Not indented here, so its own mark says it is a child, and of which parent.
  await expect(row(page, plan.title).locator(CHILD_MARK)).toHaveAttribute('aria-label', `Under "${research.title}"`);
  await expect(row(page, research.title).locator(CHILD_MARK)).toHaveCount(0);
  await expect(row(page, research.title).locator('.parent-mark .badge-text')).toHaveText('');
});

test('New session from here on a session of its own makes it a parent, and the new session its child, under it', async ({ app, page }) => {
  await app.boot({ plugins, ...fixture });
  await openMenu(page, loose.title);
  await menuItem(page, 'New session from here').click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  const [[cwd, launch]] = (await app.calls('startTerminal')) as [string, TerminalLaunch][];
  expect(cwd).toBe(PROJECT);
  await expect.poll(() => parentKeeps(app)).toEqual([
    [PARENTS, loose.id, { parent: true }],
    [PARENTS, launch.sessionId, { of: loose.id }],
  ]);
  await expect(row(page, loose.title).locator('.parent-mark .badge-text')).toHaveText('1');
  await expect(row(page, 'New: demo')).toHaveClass(/\bchild\b/);
});

test('New session from here on a child starts the new session under the same parent', async ({ app, page }) => {
  await app.boot({ plugins, ...fixture });
  await openMenu(page, plan.title);
  await menuItem(page, 'New session from here').click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  const [[, launch]] = (await app.calls('startTerminal')) as [string, TerminalLaunch][];
  await expect.poll(() => parentKeeps(app)).toEqual([[PARENTS, launch.sessionId, { of: research.id }]]);
  await expect(row(page, research.title).locator('.parent-mark .badge-text')).toHaveText('2');
});

test('a parent cleared in its tab stays the parent, and its successor becomes its child', async ({ app, page }) => {
  const next = '00000000-0000-4000-8000-0000000000cc';
  await app.boot({ plugins, sessions: [loose], history: { [loose.id]: [], [next]: [] }, sessionData: work([loose.id]) });
  await row(page, loose.title).click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  const [[, launch]] = (await app.calls('startTerminal')) as [string, TerminalLaunch][];
  expect(await app.emit('onTerminalData', 1, 'claude is here')).toBe(1);
  expect(await app.emit('onSessionStart', next, launch.tabToken ?? '', 'clear')).toBe(1);
  await expect.poll(() => parentKeeps(app)).toEqual([[PARENTS, next, { of: loose.id }]]);

  await openMenu(page, 'New: demo');
  await expect(menuItem(page, 'Detach from parent')).toBeVisible();
  await page.keyboard.press('Escape');
  await openMenu(page, loose.title);
  await expect(menuItem(page, 'Remove as parent')).toBeVisible();
});

test("its items sit among the app's in a session's menu: New session from here after the fork, Make parent and Attach to a parent after the marks", async ({ app, page }) => {
  await app.boot({ plugins, ...fixture, settings: DIMMED });
  await openMenu(page, loose.title);
  const labels = await page.locator('.kebab-menu:not(.submenu) button.menu-row').allTextContents();
  const at = (label: string): number => {
    expect(labels).toContain(label);
    return labels.indexOf(label);
  };
  expect(at('New session from here')).toBe(at('Fork this session') + 1);
  expect(at('Make parent')).toBeGreaterThan(at('Clear needs you'));
  expect(at('Attach to a parent')).toBe(at('Make parent') + 1);
  expect(at('Attach to a parent')).toBeLessThan(at('Select…'));
});
