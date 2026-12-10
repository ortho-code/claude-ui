import type { Page } from '@playwright/test';
import { expect, test } from '../support/harness';

// The Editor is a plugin the app ships, so its window code loads when first needed, as any plugin's does: not as the window starts.

/** Whether the page has fetched the Editor's window code. */
const editorFetched = (page: Page): Promise<boolean> => page.evaluate(() => performance.getEntriesByType('resource').some((entry) => entry.name.includes('claude-ui/editor/window.js')));

test("the Editor's window code is not loaded as the window starts, with no Explorer panel and no file opened", async ({ app, page }) => {
  await app.boot();
  await expect(page.locator('#sessions .session').first()).toBeVisible();
  // Long enough for main's first list of the plugins to have come and gone.
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 300)));
  expect(await editorFetched(page)).toBe(false);
});
