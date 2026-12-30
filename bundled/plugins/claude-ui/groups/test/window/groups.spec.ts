import type { Page } from '@playwright/test';
import type { PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';
import { defaultUi, expect, group, groupHeading, groupHeadings, HOME, project, projectHeading, PROJECT, row, rows, session, tabBarGroupRow, tabBarGroups, tabBarProjectRow, tabLabelsIn, test, titlesIn, type WindowState } from '@ortho-code/claude-ui-plugin-kit/window/experimental';
import { filedIn, grouped, GROUPS, groupKeeps, readGroups } from './groups';

// A group is made, renamed, moved and deleted from the list, and the tab bar, which clusters tabs by group, follows every change at once (the one-behaviour rule in CLAUDE.md).
const OTHER = `${HOME}/projects/other`;
const loose = session({ id: '00000000-0000-4000-8000-0000000000e1', title: 'Loose session' });
const inAlpha = session({ id: '00000000-0000-4000-8000-0000000000e2', title: 'In Alpha' });
const inBeta = session({ id: '00000000-0000-4000-8000-0000000000e3', title: 'In Beta' });
const elsewhere = session({ id: '00000000-0000-4000-8000-0000000000e4', title: 'Over there', cwd: OTHER, repoRoot: OTHER });
const sessions = [loose, inAlpha, inBeta, elsewhere];
const fixture = {
  sessions,
  projectOrder: [PROJECT, OTHER],
  activeProject: null,
  openSessions: sessions.map((s) => s.id),
  history: Object.fromEntries(sessions.map((s) => [s.id, []])),
  ...grouped(
    [
      { id: 'g-beta', name: 'Beta', project: PROJECT },
      { id: 'g-alpha', name: 'Alpha', project: PROJECT },
    ],
    { [inAlpha.id]: 'g-alpha', [inBeta.id]: 'g-beta' },
  ),
};
let plugins: PluginRead[];
test.beforeAll(async () => {
  plugins = [await readGroups()];
});

const groupMenu = async (page: Page, name: string, label: string): Promise<void> => {
  await groupHeading(page, name).locator('.group-kebab').click();
  await page.locator('.kebab-menu button', { hasText: label }).click();
};
const answerPrompt = async (page: Page, text: string): Promise<void> => {
  await expect(page.locator('#rename-overlay')).toBeVisible();
  await page.locator('#rename-input').fill(text);
  await page.locator('#rename-ok').click();
  await expect(page.locator('#rename-overlay')).toBeHidden();
};

test('a group made from a row takes the row, and its tab moves into the group\'s row in the tab bar', async ({ app, page }) => {
  await app.boot({ plugins, ...fixture });
  await row(page, loose.title).locator('.session-kebab').click();
  await page.locator('.kebab-menu button', { hasText: 'Move to group' }).click();
  await page.locator('.kebab-menu.submenu button', { hasText: 'New group…' }).click();
  await answerPrompt(page, 'Gamma');

  // At the top of its project, holding the row it was made from.
  await expect(groupHeadings(page)).toHaveText(['Gamma', 'Beta', 'Alpha']);
  await expect(titlesIn(group(page, 'Gamma'))).toHaveText([loose.title]);
  await expect(tabBarGroups(page)).toHaveText(['Gamma', 'Beta', 'Alpha']);
  await expect(tabLabelsIn(tabBarGroupRow(page, 'Gamma'))).toHaveText([loose.title]);
  // Kept as the groups plugin's: the group in its own data, and the row's group in its part.
  const kept = (await app.calls('keepPluginData')).filter(([plugin]) => plugin === GROUPS).at(-1) as [string, { groups: { id: string; name: string; project: string }[] }];
  expect(kept[0]).toBe(filedIn('', null)[0]);
  expect(kept[1].groups[0]).toMatchObject({ name: 'Gamma', project: PROJECT });
  expect(await groupKeeps(app)).toEqual([filedIn(loose.id, kept[1].groups[0].id)]);
});

// A new group lands at the top of its project, which can be far from the row or heading it was made from, so the list goes to it (docs/architecture/sessions.md § App-side metadata and session groups).
test('a group made from a row far down its project takes the list up to it', async ({ app, page }) => {
  // Enough rows above the one it is made from that the project's top is out of sight once that row is.
  const filler = Array.from({ length: 40 }, (_, i) => session({ id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, title: `Filler ${i}` }));
  const last = session({ id: '00000000-0000-4000-8000-0000000000f1', title: 'The last row', lastActivity: '2026-09-29T08:00:00.000Z' });
  await app.boot({ plugins, sessions: [...filler, last] });
  await row(page, last.title).locator('.session-kebab').click();
  await expect(rows(page).first()).not.toBeInViewport();

  await page.locator('.kebab-menu button', { hasText: 'Move to group' }).click();
  await page.locator('.kebab-menu.submenu button', { hasText: 'New group…' }).click();
  await answerPrompt(page, 'Gamma');
  await expect(titlesIn(group(page, 'Gamma'))).toHaveText([last.title]);
  await expect(groupHeading(page, 'Gamma')).toBeInViewport();
});

test("a group made from a folded project's options unfolds the project to show it", async ({ app, page }) => {
  await app.boot({ plugins, ...fixture });
  await projectHeading(page, 'demo').click();
  await expect(project(page, 'demo')).toHaveClass(/\bcollapsed\b/);

  await projectHeading(page, 'demo').locator('.project-kebab').click();
  await page.locator('.kebab-menu button', { hasText: 'New group…' }).click();
  await answerPrompt(page, 'Gamma');
  await expect(project(page, 'demo')).not.toHaveClass(/\bcollapsed\b/);
  await expect(groupHeadings(page)).toHaveText(['Gamma', 'Beta', 'Alpha']);
  await expect(groupHeading(page, 'Gamma')).toBeInViewport();
});

test('a group made empty under a filter is not drawn, and a toast says where it went', async ({ app, page }) => {
  await app.boot({ plugins, ...fixture });
  await page.locator('#filter-toggle').click();
  // Matches no row in a group, so no group is drawn.
  await page.locator('#search').fill('loose');
  await expect(groupHeadings(page)).toHaveCount(0);

  await projectHeading(page, 'demo').locator('.project-kebab').click();
  await page.locator('.kebab-menu button', { hasText: 'New group…' }).click();
  await answerPrompt(page, 'Gamma');
  await expect(page.locator('#toast-message')).toHaveText('Group "Gamma" created. Empty groups are hidden while a filter is on, so it shows once you clear it.');
  await expect(groupHeadings(page)).toHaveCount(0);

  await page.locator('#search').fill('');
  await expect(groupHeadings(page)).toHaveText(['Gamma', 'Beta', 'Alpha']);
});

test('moving, renaming and deleting a group shows in the list and the tab bar together', async ({ app, page }) => {
  await app.boot({ plugins, ...fixture });
  await expect(groupHeadings(page)).toHaveText(['Beta', 'Alpha']);
  await expect(tabBarGroups(page)).toHaveText(['Beta', 'Alpha']);

  await groupMenu(page, 'Alpha', 'Move to top');
  await expect(groupHeadings(page)).toHaveText(['Alpha', 'Beta']);
  await expect(tabBarGroups(page)).toHaveText(['Alpha', 'Beta']);

  await groupMenu(page, 'Alpha', 'Rename…');
  await answerPrompt(page, 'Delta');
  await expect(groupHeadings(page)).toHaveText(['Delta', 'Beta']);
  await expect(tabBarGroups(page)).toHaveText(['Delta', 'Beta']);

  // Its session goes back under the project, and its tab back into the project's own row.
  await groupMenu(page, 'Delta', 'Delete group');
  await expect(groupHeadings(page)).toHaveText(['Beta']);
  await expect(tabBarGroups(page)).toHaveText(['Beta']);
  await expect(tabLabelsIn(tabBarProjectRow(page, 'demo'))).toHaveText([loose.title, inAlpha.title]);
  // Each kept as the groups plugin's own data: moved to the top, renamed, then gone, and its session out of it.
  expect(((await app.calls('keepPluginData')).filter(([plugin]) => plugin === GROUPS) as [string, { groups: { name: string }[] }][]).map(([, data]) => data.groups.map((group) => group.name))).toEqual([['Alpha', 'Beta'], ['Delta', 'Beta'], ['Beta']]);
  expect(await groupKeeps(app)).toEqual([filedIn(inAlpha.id, null)]);
});

test('a stored fold of a group that is gone is forgotten, and the fold of one that is there kept', async ({ app, page }) => {
  const uiState: WindowState = { ...defaultUi(), collapsedGroups: ['g-gone', 'g-alpha'] };
  await app.boot({ plugins, ...fixture, uiState });
  await expect(group(page, 'Alpha')).toHaveClass(/\bcollapsed\b/);

  // Any change to the sidebar writes its folds; what it writes no longer names the group that is gone.
  await projectHeading(page, 'other').click();
  await expect.poll(async () => (await app.saved())?.collapsedGroups).toEqual(['g-alpha']);
  expect((await app.calls('setUiState')).some(([ui]) => (ui as WindowState).collapsedGroups.includes('g-gone'))).toBe(false);
});
