import type { Page } from '@playwright/test';
import { DIMMED, PROJECT, session } from '../../../support/fixture';
import { expect, test } from '../../../support/harness';
import { group, menuItem, row, tab, titlesIn, toastButton } from '../../../support/window';

// A piece of work: a parent, the session it hangs from, and its children, which sit in its group (docs/architecture/session-list.md § Parents).
const research = session({ id: '00000000-0000-4000-8000-0000000000f1', title: 'Research' });
const plan = session({ id: '00000000-0000-4000-8000-0000000000f2', title: 'Plan' });
const loose = session({ id: '00000000-0000-4000-8000-0000000000f3', title: 'Loose' });
const groups = [
  { id: 'g-work', name: 'Work', repoRoot: PROJECT },
  { id: 'g-other', name: 'Other', repoRoot: PROJECT },
];
const fixture = {
  sessions: [research, plan, loose],
  history: { [research.id]: [], [plan.id]: [], [loose.id]: [] },
  openSessions: [research.id],
  groupState: { groups, groupOf: { [research.id]: 'g-work', [plan.id]: 'g-work' }, parents: [research.id], parentOf: { [plan.id]: research.id } },
};

const openMenu = (page: Page, title: string): Promise<void> => row(page, title).locator('.session-kebab').click();

test('a parent wears the hub on its row and its tab, saying how many sessions are under it', async ({ app, page }) => {
  await app.boot(fixture);
  await expect(row(page, research.title).locator('.parent-mark')).toBeVisible();
  await expect(row(page, research.title).locator('.parent-mark')).toHaveAttribute('aria-label', 'Parent of 1 session');
  await expect(tab(page, research.title).locator('.tab-parent')).toBeVisible();
  await expect(row(page, plan.title).locator('.parent-mark')).toBeHidden();
});

test('Make parent puts the hub on the row; a child cannot be made one', async ({ app, page }) => {
  // Every item listed, so the one a child cannot take shows, dimmed with why.
  await app.boot({ ...fixture, settings: DIMMED });
  await openMenu(page, loose.title);
  await menuItem(page, 'Make parent').click();
  await expect.poll(() => app.calls('makeParent')).toEqual([[loose.id]]);
  await expect(row(page, loose.title).locator('.parent-mark')).toBeVisible();

  await openMenu(page, plan.title);
  await expect(menuItem(page, 'Make parent')).toHaveClass(/\bunavailable\b/);
});

test("Attach to a parent moves the session into the parent's group as its child", async ({ app, page }) => {
  await app.boot(fixture);
  await openMenu(page, loose.title);
  await menuItem(page, 'Attach to a parent').hover();
  await page.locator('.kebab-menu.submenu button', { hasText: research.title }).click();
  await expect.poll(() => app.calls('attachToParent')).toEqual([[[loose.id], research.id]]);
  await expect(titlesIn(group(page, 'Work'))).toHaveText([research.title, plan.title, loose.title].sort((a, b) => fixtureOrder(a) - fixtureOrder(b)));
  await openMenu(page, loose.title);
  await expect(menuItem(page, 'Detach from parent')).toBeVisible();
});

test("moving a child to another group detaches it, and the toast's Undo puts it back under its parent", async ({ app, page }) => {
  await app.boot(fixture);
  await openMenu(page, plan.title);
  await menuItem(page, 'Move to group').hover();
  await page.locator('.kebab-menu.submenu button', { hasText: 'Other' }).click();
  await expect(titlesIn(group(page, 'Other'))).toHaveText([plan.title]);
  await expect(page.locator('#toast')).toContainText(`"${plan.title}" was detached from its parent`);

  await toastButton(page, 'Undo').click();
  await expect.poll(() => app.calls('attachToParent')).toEqual([[[plan.id], research.id]]);
  await expect(titlesIn(group(page, 'Work'))).toContainText([plan.title]);
});

test("removing a parent with children detaches them, and the toast's Undo makes it their parent again", async ({ app, page }) => {
  await app.boot(fixture);
  await openMenu(page, research.title);
  await menuItem(page, 'Remove as parent').click();
  await expect(page.locator('#toast')).toContainText(`"${research.title}" is no longer a parent; 1 session detached`);
  await expect(row(page, research.title).locator('.parent-mark')).toBeHidden();

  await toastButton(page, 'Undo').click();
  await expect.poll(() => app.calls('attachToParent')).toEqual([[[plan.id], research.id]]);
  await expect(row(page, research.title).locator('.parent-mark')).toHaveAttribute('aria-label', 'Parent of 1 session');
});

test("the bar's New group… moves a parent and its child ticked together as one piece of work", async ({ app, page }) => {
  await app.boot(fixture);
  await group(page, 'Work').locator('> .section-heading .group-kebab').click();
  await page.locator('.kebab-menu:not(.submenu) button.menu-row', { hasText: /^Select sessions…$/ }).click();
  await page.locator('#bulk-bar [data-act="move"]').click();
  await page.locator('.kebab-menu button.menu-row', { hasText: /^New group…$/ }).click();
  await page.locator('#rename-input').fill('Next');
  await page.locator('#rename-ok').click();

  await expect(titlesIn(group(page, 'Next'))).toHaveCount(2);
  await expect(page.locator('#toast')).not.toContainText('detached');
  await page.keyboard.press('Escape');
  await openMenu(page, plan.title);
  await expect(menuItem(page, 'Detach from parent')).toBeVisible();
});

/** Where a session sorts in a group: last worked on first, which the fixture leaves to each session's order of creation. */
function fixtureOrder(title: string): number {
  return fixture.sessions.findIndex((s) => s.title === title);
}
