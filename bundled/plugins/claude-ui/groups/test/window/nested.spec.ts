import type { Page } from '@playwright/test';
import { expect, group, menuItem, PROJECT, row, session, test, titlesIn, type TerminalLaunch } from '@claude-ui/plugin-kit/window/experimental';
import { filedIn, GROUP_MOVE, groupKeeps } from './groups';

// A session nested under another, by the pieces of work the app ships as the nesting, is drawn in its head's group, so the groups move and file it with its head (docs/architecture/session-list.md § Parents).
const research = session({ id: '00000000-0000-4000-8000-0000000000f1', title: 'Research' });
const plan = session({ id: '00000000-0000-4000-8000-0000000000f2', title: 'Plan' });
const groups = [
  { id: 'g-work', name: 'Work', repoRoot: PROJECT },
  { id: 'g-other', name: 'Other', repoRoot: PROJECT },
];
const fixture = {
  sessions: [research, plan],
  history: { [research.id]: [], [plan.id]: [] },
  openSessions: [research.id],
  groupState: { groups, groupOf: { [research.id]: 'g-work', [plan.id]: 'g-work' }, parents: [research.id], parentOf: { [plan.id]: research.id } },
};

const openMenu = (page: Page, title: string): Promise<void> => row(page, title).locator('.session-kebab').click();

test("the bar's New group… moves a parent and its child ticked together as one piece of work", async ({ app, page }) => {
  await app.boot(fixture);
  await group(page, 'Work').locator('> .section-heading .group-kebab').click();
  await page.locator('.kebab-menu:not(.submenu) button.menu-row', { hasText: /^Select sessions…$/ }).click();
  await page.locator(`#bulk-bar [data-act="${GROUP_MOVE}"]`).click();
  await page.locator('.kebab-menu button.menu-row', { hasText: /^New group…$/ }).click();
  await page.locator('#rename-input').fill('Next');
  await page.locator('#rename-ok').click();

  await expect(titlesIn(group(page, 'Next'))).toHaveCount(2);
  await expect(page.locator('#toast')).not.toContainText('detached');
  await page.keyboard.press('Escape');
  await openMenu(page, plan.title);
  await expect(menuItem(page, 'Detach from parent')).toBeVisible();
});

test("a fork of a child is filed in the group the child is drawn in, its parent's, whatever the child's own group says", async ({ app, page }) => {
  await app.boot({ ...fixture, groupState: { ...fixture.groupState, groupOf: { ...fixture.groupState.groupOf, [plan.id]: 'g-other' } } });
  await openMenu(page, plan.title);
  await menuItem(page, 'Fork this session').click();
  await page.locator('#rename-ok').click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  const forked = ((await app.calls('startTerminal')) as [string, TerminalLaunch][])[0][1].sessionId;
  await expect.poll(() => groupKeeps(app)).toEqual([filedIn(forked, 'g-work')]);
});
