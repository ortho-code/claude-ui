import type { Locator, Page } from '@playwright/test';
import type { NodeState } from '../../../../src/shared/panels';
import { type BridgeFixture, session } from '../../support/fixture';
import { type App, expect, test } from '../../support/harness';
import { groupHeading, projectHeading, row, tab, tabBarGroup, tabBarProject, tabLabel } from '../../support/window';
import { here, keptChanges, LAYOUT, OTHER, railItem, there, withLayout } from './layout';
import { onStandIns } from '../../plugins/stand-ins';

// A press that asks to see the session list brings it into view, from a folded group, from behind another panel and from another panel's full screen; opening a session from a tab leaves the layout and the list as they are.
const sidebar = (page: Page): Locator => page.locator('#sidebar');
const terminalArea = (page: Page): Locator => page.locator('#terminal-pane');
const unfoldSidebar = (page: Page): Locator => page.getByRole('button', { name: 'Unfold sidebar' });
const item = (page: Page, label: string): Locator => page.locator('.kebab-menu button.menu-row').filter({ hasText: new RegExp(`^${label}$`) });

// Enough rows above the other project that its heading starts out of sight once the list is on show, so a press that does not scroll is caught.
const filler = Array.from({ length: 40 }, (_, i) => session({ id: `00000000-0000-4000-8000-${String(1000 + i).padStart(12, '0')}`, title: `Filler ${i}` }));

const booted = (layout: unknown, nodes: Record<string, NodeState>): Partial<BridgeFixture> => ({
  ...withLayout(layout, nodes),
  sessions: [...filler, here, there],
  activeProject: null,
  openSessions: [here.id, there.id],
  activeSession: here.id,
  history: { [here.id]: [], [there.id]: [] },
  ...onStandIns({ shelves: [{ id: 'g-work', name: 'Work', project: OTHER }], on: { [there.id]: 'g-work' } }),
});

/** The layout guide's layout with the session list sharing the sidebar's group with a command panel. */
const SHARED = structuredClone(LAYOUT);
SHARED.root.columns[0].panels!.push({ id: 'status2', type: 'command', title: 'Status', icon: 'git', options: { command: 'git status --short' } });

test("a project's tab-bar label unfolds a folded sidebar and lands on the project", async ({ app, page }) => {
  await app.boot(booted(LAYOUT, { sidebar: { folded: true } }));
  await expect(sidebar(page)).toBeHidden();

  await tabBarProject(page, 'other').click();
  await expect(sidebar(page)).toBeVisible();
  await expect(projectHeading(page, 'other')).toBeInViewport();
  await expect.poll(() => keptChanges(app)).toEqual([{ id: 'sidebar', field: 'folded', value: null }]);
});

test("a group's tab-bar label unfolds a folded sidebar and lands on the group", async ({ app, page }) => {
  await app.boot(booted(LAYOUT, { sidebar: { folded: true } }));
  await tabBarGroup(page, 'Work').click();
  await expect(sidebar(page)).toBeVisible();
  await expect(groupHeading(page, 'Work')).toBeInViewport();
});

test("Show in list on a tab's menu unfolds a folded sidebar and lands on the row", async ({ app, page }) => {
  await app.boot(booted(LAYOUT, { sidebar: { folded: true } }));
  await tab(page, there.title).locator('.tab-kebab').click();
  await item(page, 'Show in list').click();
  await expect(sidebar(page)).toBeVisible();
  await expect(row(page, there.title)).toBeInViewport();
});

test("a project's tab-bar label brings the session list forward from behind another panel in its group", async ({ app, page }) => {
  await app.boot(booted(SHARED, { sidebar: { active: 'status2' } }));
  await expect(sidebar(page)).toBeHidden();

  await tabBarProject(page, 'other').click();
  await expect(sidebar(page)).toBeVisible();
  await expect(railItem(page, /^Sessions/)).toHaveClass(/\bshown\b/);
  await expect(projectHeading(page, 'other')).toBeInViewport();
});

test("a project's tab-bar label brings the layout back from the terminal area's full screen", async ({ app, page }) => {
  await app.boot(booted(LAYOUT, {}));
  await terminalArea(page).locator('.tabbar-end').getByRole('button', { name: 'Full screen' }).click();
  await expect(sidebar(page)).toBeHidden();

  await tabBarProject(page, 'other').click();
  await expect(sidebar(page)).toBeVisible();
  await expect(terminalArea(page).getByRole('button', { name: 'Full screen' })).toHaveAttribute('aria-pressed', 'false');
  await expect(projectHeading(page, 'other')).toBeInViewport();
});

test("a tab's click leaves a folded sidebar folded", async ({ app, page }) => {
  await app.boot(booted(LAYOUT, { sidebar: { folded: true } }));
  await tabLabel(page, there.title).click();
  await expect(tab(page, there.title)).toHaveClass(/\bactive\b/);
  await expect(unfoldSidebar(page)).toBeVisible();
  await expect(sidebar(page)).toBeHidden();
  expect(await keptChanges(app)).toEqual([]);
});

test("a tab's click with the sidebar folded leaves the list where it stood once the sidebar is unfolded", async ({ app, page }) => {
  await app.boot(booted(LAYOUT, { sidebar: { folded: true } }));
  await tabLabel(page, there.title).click();
  await expect(tab(page, there.title)).toHaveClass(/\bactive\b/);

  await unfoldSidebar(page).click();
  await expect(row(page, 'Filler 0')).toBeInViewport();
  await expect(row(page, there.title)).not.toBeInViewport();
});

// A second tab in `here`'s project, so both share the tab bar's row while it is folded to the one on show.
const second = session({ id: '00000000-0000-4000-8000-0000000000d2', title: 'Second here' });
const twoTabs = (nodes: Record<string, NodeState>): Partial<BridgeFixture> => ({
  ...booted(LAYOUT, nodes),
  sessions: [...filler, here, second, there],
  openSessions: [here.id, second.id],
  history: { [here.id]: [], [second.id]: [] },
});

/** Start both tabs, then leave `here` on show with the keyboard in its terminal. */
async function bothRunning(app: App, page: Page): Promise<void> {
  await tabLabel(page, second.title).click();
  await tabLabel(page, here.title).click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(2);
  const typing = page.locator('.term.active .xterm-helper-textarea');
  await typing.focus();
  await expect(typing).toBeFocused();
}

test('a click on the tab on show while typing in its terminal unfolds a folded sidebar and lands on its row', async ({ app, page }) => {
  await app.boot(twoTabs({ sidebar: { folded: true } }));
  await bothRunning(app, page);
  await expect(sidebar(page)).toBeHidden();

  await tabLabel(page, here.title).click();
  await expect(sidebar(page)).toBeVisible();
  await expect(row(page, here.title)).toBeInViewport();
});

test('a click on the tab on show with the keyboard elsewhere leaves a folded sidebar folded', async ({ app, page }) => {
  await app.boot(twoTabs({ sidebar: { folded: true } }));
  await bothRunning(app, page);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

  await tabLabel(page, here.title).click();
  await expect(tab(page, here.title)).toHaveClass(/\bactive\b/);
  await expect(sidebar(page)).toBeHidden();
});

test('a double-click on a tab not on show leaves a folded sidebar folded', async ({ app, page }) => {
  await app.boot(twoTabs({ sidebar: { folded: true } }));
  await bothRunning(app, page);

  await tabLabel(page, second.title).dblclick();
  await expect(tab(page, second.title)).toHaveClass(/\bactive\b/);
  await expect(sidebar(page)).toBeHidden();
});

test('the tab on show says on hover that a click on it shows its session in the list, and a tab not on show does not', async ({ app, page }) => {
  await app.boot(twoTabs({}));
  await expect(tabLabel(page, here.title)).toHaveAttribute('data-tooltip', /\nClick again to show it in the session list$/);
  await expect(tabLabel(page, second.title)).not.toHaveAttribute('data-tooltip', /Click again/);
});

test("in Recent, a project's tab-bar label unfolds a folded sidebar and lands on the project's newest row", async ({ app, page }) => {
  await app.boot(booted(LAYOUT, { sidebar: { folded: true }, sessions: { view: 'recent' } }));
  await tabBarProject(page, 'other').click();
  await expect(sidebar(page)).toBeVisible();
  await expect(row(page, there.title)).toBeInViewport();
});
