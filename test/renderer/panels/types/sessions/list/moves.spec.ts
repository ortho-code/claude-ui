import type { Locator, Page } from '@playwright/test';
import { DIMMED, HOME, PROJECT, session } from '../../../../support/fixture';
import { expect, test } from '../../../../support/harness';
import { chooseProject, projectHeading } from '../../../../support/window';

// A project's options offer the moves that would move it, and never one that would do nothing: the first has no way up, the last no way down, a lone one none, and none while a filter or a project view could hide a neighbour it would move past.
// A group's moves are its plugin's own.
const OTHER = `${HOME}/projects/other`;
const THIRD = `${HOME}/projects/third`;
const inFirst = session({ id: '00000000-0000-4000-8000-0000000000d1', title: 'In First' });
const inMiddle = session({ id: '00000000-0000-4000-8000-0000000000d2', title: 'In Middle' });
const inLast = session({ id: '00000000-0000-4000-8000-0000000000d3', title: 'In Last' });
const inLone = session({ id: '00000000-0000-4000-8000-0000000000d4', title: 'In Lone', cwd: OTHER, repoRoot: OTHER });
const inThird = session({ id: '00000000-0000-4000-8000-0000000000d5', title: 'In third, loose', cwd: THIRD, repoRoot: THIRD });
const fixture = {
  sessions: [inFirst, inMiddle, inLast, inLone, inThird],
  projectOrder: [PROJECT, OTHER, THIRD],
  activeProject: null,
  // Every item listed, a Jump to group with nowhere to go among them, so each heading's options read the same whatever can be done now.
  settings: DIMMED,
};

// The ways to add something there, the heading's own, on a project Jump to group, and the moves last of all (heading-menu.spec.ts).
const PROJECT_OWN = ['New session', 'New worktree session…', 'New session in group', '—', 'Select sessions…', 'Rename…', 'Copy path', '—', 'Jump to group'];
const ALL_MOVES = ['Move to top', 'Move up', 'Move down', 'Move to bottom'];

/** Open the options behind `kebab` and read them as they are listed, a rule as "—", after the header that names the heading. */
async function optionsOf(page: Page, kebab: Locator): Promise<string[]> {
  await kebab.click();
  return page
    .locator('.kebab-menu:not(.submenu) > .menu-list')
    .evaluate((menu) => [...menu.children].filter((child) => !child.classList.contains('menu-header')).map((child) => (child.classList.contains('menu-separator') ? '—' : child.textContent)));
}
const projectOptions = (page: Page, name: string): Promise<string[]> => optionsOf(page, projectHeading(page, name).locator('.project-kebab'));

test("a project's options move it only where it can go", async ({ app, page }) => {
  await app.boot(fixture);
  expect(await projectOptions(page, 'demo')).toEqual([...PROJECT_OWN, '—', 'Move down', 'Move to bottom']);
  expect(await projectOptions(page, 'other')).toEqual([...PROJECT_OWN, '—', ...ALL_MOVES]);
  expect(await projectOptions(page, 'third')).toEqual([...PROJECT_OWN, '—', 'Move to top', 'Move up']);
});

test('while a filter is on, a project offers no move', async ({ app, page }) => {
  await app.boot(fixture);
  await page.locator('#filter-toggle').click();
  // Matches every row, so every project is still drawn.
  await page.locator('#search').fill('in');
  expect(await projectOptions(page, 'other')).toEqual(PROJECT_OWN);
});

test('in a project, its heading offers no move', async ({ app, page }) => {
  await app.boot(fixture);
  await chooseProject(page, 'other');
  expect(await projectOptions(page, 'other')).toEqual(PROJECT_OWN);
});
