import { PROJECT, session, startingOn } from '../../../../support/fixture';
import { expect, test } from '../../../../support/harness';
import { pickView, row, viewMenu } from '../../../../support/window';

// Everything, the app's own view, holds every session, finished ones among them, so a filter on it reaches any session; a plugin's view may hold fewer, such as those not finished.
const open = session({ id: '00000000-0000-4000-8000-0000000000e1', title: 'Still going', lastActivity: '2026-12-02T09:00:00.000Z' });
const done = session({ id: '00000000-0000-4000-8000-0000000000e2', title: 'All done', lastActivity: '2026-12-02T10:00:00.000Z' });
// In the order main lists them, last worked on first, which a view by project keeps.
const fixture = { sessions: [done, open], activeProject: PROJECT, finished: { [done.id]: Date.parse('2026-12-02T10:30:00.000Z') }, history: { [open.id]: [], [done.id]: [] } };
const titles = (page: import('@playwright/test').Page): import('@playwright/test').Locator => page.locator('#sessions .session .card-title');

test('with no view of a plugin in force, the list starts on Everything, the finished session in it', async ({ app, page }) => {
  await app.boot(fixture);
  await expect(viewMenu(page)).toHaveText('Everything');
  await expect(titles(page)).toHaveText([done.title, open.title]);
});

test('Everything lists a finished session beside an unfinished one in its project, last worked on first, the finished one as a finished row', async ({ app, page }) => {
  await app.boot(fixture);
  await pickView(page, 'Everything');
  await expect(titles(page)).toHaveText([done.title, open.title]);
  await expect(row(page, done.title).locator('.card-meta')).toContainText('finished');
  await expect(row(page, open.title).locator('.card-meta')).not.toContainText('finished');
});

test('a filter on Everything reaches a finished session, where on a view of those not finished it finds none', async ({ app, page }) => {
  await app.boot({ ...fixture, ...startingOn('open') });
  await page.locator('#search').fill('is:finished');
  await expect(titles(page)).toHaveCount(0);
  await pickView(page, 'Everything');
  await expect(titles(page)).toHaveText([done.title]);
  await expect(page.locator('#filter-status')).toContainText('1 of 2');
});
