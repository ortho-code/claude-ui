import { cssName } from '../../../../../../src/shared/plugins/full-names';
import { TABS_OPEN } from '../../../../../../src/shared/plugins/tabs';
import type { Page } from '@playwright/test';
import { ticketsReport } from '../../../../../tickets';
import { session, sorted } from '../../../../support/fixture';
import { expect, test } from '../../../../support/harness';
import { sortedTitles, tabLabel } from '../../../../support/window';

// Each pill narrows the list to what it names, is shown pressed, and a second press gives the whole list back; which session meets which pill's term is the query fields', unit-tested on their own, so this holds the wiring.
const plain = session({ id: '00000000-0000-4000-8000-0000000000c1', title: 'A plain one' });
const worktree = session({ id: '00000000-0000-4000-8000-0000000000c2', title: 'In a worktree', worktree: 'feature-x' });
const sibling = session({ id: '00000000-0000-4000-8000-0000000000c3', title: 'A sibling', isSibling: true, siblingIds: ['00000000-0000-4000-8000-0000000000c4'] });
const itsSibling = session({ id: '00000000-0000-4000-8000-0000000000c4', title: 'Its sibling', isSibling: true, siblingIds: ['00000000-0000-4000-8000-0000000000c3'] });
const gone = session({ id: '00000000-0000-4000-8000-0000000000c6', title: 'Its folder is gone', cwdExists: false });
const tabbed = session({ id: '00000000-0000-4000-8000-0000000000c7', title: 'With a tab' });
const leftWorktree = session({ id: '00000000-0000-4000-8000-0000000000c8', title: 'Left a worktree', leftWorktree: 'feature-y' });
const withTicket = session({ id: '00000000-0000-4000-8000-0000000000c9', title: 'Named a ticket' });
const everyone = [plain, worktree, sibling, itsSibling, gone, tabbed, leftWorktree, withTicket];
const fixture = { sessions: everyone, openSessions: [tabbed.id], history: { [tabbed.id]: [] }, pluginLinks: [ticketsReport({ [withTicket.id]: [{ n: 1 }] })] };

/** Press a pill, see the list it leaves, and press it again for the whole list back. */
async function pressAndBack(page: Page, pill: string, shows: string[]): Promise<void> {
  const button = page.locator(`#${pill}`);
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => sortedTitles(page)).toEqual(shows);
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => sortedTitles(page)).toEqual(sorted(...everyone));
}

for (const [pill, name, shows] of [
  ['worktree-filter', 'worktree', sorted(worktree, leftWorktree)],
  ['sibling-filter', 'siblings', sorted(sibling, itsSibling)],
  ['acme--tickets--ticket-filter', 'ticket', sorted(withTicket)],
  ['gone-filter', 'gone', sorted(gone)],
  [`${cssName(TABS_OPEN)}-filter`, 'open', sorted(tabbed)],
] as const) {
  test(`the ${name} pill narrows the list to its sessions, and a second press undoes it`, async ({ app, page }) => {
    await app.boot(fixture);
    await expect.poll(() => sortedTitles(page)).toEqual(sorted(...everyone));
    await page.locator('#filter-toggle').click();
    await pressAndBack(page, pill, shows);
  });
}

test('the live pill narrows the list to the sessions running, and a second press undoes it', async ({ app, page }) => {
  await app.boot(fixture);
  await page.locator('#filter-toggle').click();
  // Open but not running: live leaves nothing.
  await page.locator('#live-filter').click();
  await expect.poll(() => sortedTitles(page)).toEqual([]);
  await page.locator('#live-filter').click();

  await tabLabel(page, tabbed.title).click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  await pressAndBack(page, 'live-filter', sorted(tabbed));
});
