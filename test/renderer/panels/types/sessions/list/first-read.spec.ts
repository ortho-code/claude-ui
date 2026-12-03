import type { Page } from '@playwright/test';
import { session } from '../../../../support/fixture';
import { expect, test } from '../../../../support/harness';
import { row, switcherEntry } from '../../../../support/window';

// The window opens before main has read the sessions, which can take most of a minute: until start-up's read lands, nothing may say there are none (docs/architecture/session-list.md).
const listed = session({ title: 'Listed session' });

/** Hold every listing from the moment the bridge is installed, before the window's start-up asks for one. */
const holdListingFromBoot = async (page: Page): Promise<void> => {
  await page.addInitScript(() => {
    Object.defineProperty(window, '__claudeUiTest', {
      configurable: true,
      set(control: { hold: (name: string) => void }) {
        Object.defineProperty(window, '__claudeUiTest', { value: control, writable: true, configurable: true });
        control.hold('listSessions');
      },
    });
  });
};

test('the list and the terminal area say the sessions are being read until start-up’s read lands, then show them', async ({ app, page }) => {
  await holdListingFromBoot(page);
  await app.boot({ sessions: [listed] });
  await expect.poll(async () => (await app.calls('listSessions')).length).toBeGreaterThan(0);
  await expect(page.locator('#sidebar .empty-message')).toHaveText('Reading sessions…');
  await expect(page.getByText('Reading sessions…')).toHaveCount(2);
  await expect(page.getByText(/No sessions/)).toHaveCount(0);

  await app.release('listSessions');
  await expect(row(page, listed.title)).toHaveCount(1);
  await expect(page.locator('#sidebar .empty-message')).toHaveCount(0);
  await expect(page.getByText('Reading sessions…')).toHaveCount(0);
});

test('the switcher counts no sessions under All until start-up’s read lands, then counts them', async ({ app, page }) => {
  await holdListingFromBoot(page);
  await app.boot({ sessions: [listed] });
  await expect.poll(async () => (await app.calls('listSessions')).length).toBeGreaterThan(0);
  await page.locator('#switcher-current').click();
  const allCount = switcherEntry(page, 'All').locator('.switcher-item-count');
  await expect(allCount).toHaveText('');

  await app.release('listSessions');
  await expect(allCount).toHaveText('1');
});
