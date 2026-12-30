import type { Locator, Page } from '@playwright/test';
import type { PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';
import { expect, groupHeading, HOME, PROJECT, row, session, test } from '@ortho-code/claude-ui-plugin-kit/window/experimental';
import { filedIn, grouped, GROUP_MOVE, groupKeeps, readGroups } from './groups';

// Move to group on the bar of selecting several files every ticked session, in one project at a time.
const a = session({ id: '00000000-0000-4000-8000-0000000000c1', title: 'Alpha' });
const b = session({ id: '00000000-0000-4000-8000-0000000000c2', title: 'Bravo' });
const c = session({ id: '00000000-0000-4000-8000-0000000000c3', title: 'Charlie' });
const OTHER = `${HOME}/projects/other`;
const elsewhere = session({ id: '00000000-0000-4000-8000-0000000000c4', title: 'Elsewhere', cwd: OTHER, repoRoot: OTHER });
const fixture = {
  sessions: [a, b, c, elsewhere],
  // All, so the other project's session is in the list too.
  activeProject: null,
  ...grouped(
    [
      { id: 'g-work', name: 'Work', project: PROJECT },
      { id: 'g-later', name: 'Later on', project: PROJECT },
    ],
    { [a.id]: 'g-work', [b.id]: 'g-work' },
  ),
};
let plugins: PluginRead[];
test.beforeAll(async () => {
  plugins = [await readGroups()];
});

const move = (page: Page): Locator => page.locator(`#bulk-bar [data-act="${GROUP_MOVE}"]`);

test('Move to group moves every ticked session, and is unavailable with sessions of two projects ticked', async ({ app, page }) => {
  await app.boot({ plugins, ...fixture });
  await groupHeading(page, 'Work').locator('.group-kebab').click();
  await page.locator('.kebab-menu:not(.submenu) button.menu-row', { hasText: /^Select sessions…$/ }).click();
  await row(page, c.title).click();
  await move(page).click();
  await page.locator('.kebab-menu button.menu-row', { hasText: /^Later on$/ }).click();
  await expect.poll(() => groupKeeps(app)).toEqual([a.id, b.id, c.id].map((id) => filedIn(id, 'g-later')));

  await row(page, a.title).click();
  await row(page, elsewhere.title).click();
  await expect(move(page)).toHaveAttribute('data-tooltip', 'The ticked sessions are in more than one project');
  // Unavailable by `aria-disabled`, so the press is forced through to show it does nothing.
  await move(page).click({ force: true });
  await expect(page.locator('.kebab-menu')).toHaveCount(0);
});
