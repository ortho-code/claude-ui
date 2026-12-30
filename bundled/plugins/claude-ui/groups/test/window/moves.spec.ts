import type { Locator, Page } from '@playwright/test';
import type { PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';
import { chooseProject, expect, groupHeading, HOME, PROJECT, session, test } from '@ortho-code/claude-ui-plugin-kit/window/experimental';
import { grouped, readGroups } from './groups';

// A group's options offer the moves that would move it, and never one that would do nothing: the first has no way up, the last no way down, a lone one none, and none while a filter could hide a neighbour it would move past.
const OTHER = `${HOME}/projects/other`;
const inFirst = session({ id: '00000000-0000-4000-8000-0000000000d1', title: 'In First' });
const inMiddle = session({ id: '00000000-0000-4000-8000-0000000000d2', title: 'In Middle' });
const inLast = session({ id: '00000000-0000-4000-8000-0000000000d3', title: 'In Last' });
const inLone = session({ id: '00000000-0000-4000-8000-0000000000d4', title: 'In Lone', cwd: OTHER, repoRoot: OTHER });
const fixture = {
  sessions: [inFirst, inMiddle, inLast, inLone],
  projectOrder: [PROJECT, OTHER],
  activeProject: null,
  ...grouped(
    [
      { id: 'g-first', name: 'First', project: PROJECT },
      { id: 'g-middle', name: 'Middle', project: PROJECT },
      { id: 'g-last', name: 'Last', project: PROJECT },
      { id: 'g-lone', name: 'Lone', project: OTHER },
    ],
    { [inFirst.id]: 'g-first', [inMiddle.id]: 'g-middle', [inLast.id]: 'g-last', [inLone.id]: 'g-lone' },
  ),
};
let plugins: PluginRead[];
test.beforeAll(async () => {
  plugins = [await readGroups()];
});

// The app's own first, then the plugin's: Rename…, Delete group, and the moves last of all.
const OWN = ['New session', 'New worktree session…', '—', 'Select sessions…', 'Rename…', 'Delete group'];
const ALL_MOVES = ['Move to top', 'Move up', 'Move down', 'Move to bottom'];

/** The options of the group `name` as they are listed, a rule as "—", after the header that names the heading. */
async function options(page: Page, name: string): Promise<string[]> {
  await groupHeading(page, name).locator('.group-kebab').click();
  const list: Locator = page.locator('.kebab-menu:not(.submenu) > .menu-list');
  return list.evaluate((menu) => [...menu.children].filter((child) => !child.classList.contains('menu-header')).map((child) => (child.classList.contains('menu-separator') ? '—' : child.textContent)));
}

test("a group's options move it only where it can go", async ({ app, page }) => {
  await app.boot({ plugins, ...fixture });
  expect(await options(page, 'First')).toEqual([...OWN, '—', 'Move down', 'Move to bottom']);
  expect(await options(page, 'Middle')).toEqual([...OWN, '—', ...ALL_MOVES]);
  expect(await options(page, 'Last')).toEqual([...OWN, '—', 'Move to top', 'Move up']);
  expect(await options(page, 'Lone')).toEqual(OWN);
});

test('while a filter is on, a group offers no move', async ({ app, page }) => {
  await app.boot({ plugins, ...fixture });
  await page.locator('#filter-toggle').click();
  // Matches every row, so every group is still drawn.
  await page.locator('#search').fill('in');
  expect(await options(page, 'Middle')).toEqual(OWN);
});

test('with one project on show, its groups still offer their moves', async ({ app, page }) => {
  await app.boot({ plugins, ...fixture });
  await chooseProject(page, 'demo');
  expect(await options(page, 'Middle')).toEqual([...OWN, '—', ...ALL_MOVES]);
});
