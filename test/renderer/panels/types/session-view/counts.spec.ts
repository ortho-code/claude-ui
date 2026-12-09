import type { Locator, Page } from '@playwright/test';
import { listsViews, PROJECT, session } from '../../../support/fixture';
import { expect, test } from '../../../support/harness';
import { withLayout } from '../../layout/layout';

// A session-view panel counts the rows of the section its view marks with "counts", on its icon and beside its title, and nothing for a view that marks none.
const asking = session({ id: '00000000-0000-4000-8000-0000000000c1', title: 'Asks here' });
const askingToo = session({ id: '00000000-0000-4000-8000-0000000000c2', title: 'Asks too' });
const quiet = session({ id: '00000000-0000-4000-8000-0000000000c3', title: 'Nothing to say' });
const fixture = { sessions: [asking, askingToo, quiet], activeProject: PROJECT, statuses: { [asking.id]: 'waiting', [askingToo.id]: 'waiting' }, history: { [asking.id]: [], [askingToo.id]: [], [quiet.id]: [] }, pluginViews: listsViews() };

/** A layout with a `session-view` panel showing `show`. */
const showing = (show: string): ReturnType<typeof withLayout> =>
  withLayout({
    version: 2,
    root: {
      id: 'window',
      columns: [
        { id: 'sidebar', size: '320px', panels: [{ id: 'sessions', type: 'sessions' }] },
        { id: 'claude', panels: [{ id: 'cli', type: 'claude' }] },
        { id: 'right', size: '360px', panels: [{ id: 'shown', type: 'session-view', options: { show } }] },
      ],
    },
  });
const header = (page: Page, title: string): Locator => page.locator('.panel-header', { hasText: title });

test('a view with a section that counts is counted beside the panel’s title, by that section’s rows', async ({ app, page }) => {
  await app.boot({ ...showing('acme/lists/split'), ...fixture });
  await expect(header(page, 'Split').locator('.panel-count')).toHaveText('2');
});

test('a view with no section that counts has no count beside the panel’s title', async ({ app, page }) => {
  await app.boot({ ...showing('acme/lists/flat'), ...fixture });
  await expect(page.locator('.session-view .session')).toHaveCount(3);
  await expect(header(page, 'Flat').locator('.panel-count')).toBeHidden();
});
