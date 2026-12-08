import { artifactsReport, githubSaid } from '../../../../../plugins';
import { session } from '../../../../support/fixture';
import { expect, test } from '../../../../support/harness';
import { row, tab } from '../../../../support/window';

// A session's PRs are the links the github plugin prints of it (docs/architecture/sessions.md § Links): its row carries a mark counting them, the mark lists them, and picking one opens its page.
const pr = (number: number): string => `https://github.com/Acme/demo/pull/${number}`;
const two = session({ id: '00000000-0000-4000-8000-0000000000d1', title: 'Linked two PRs' });
const one = session({ id: '00000000-0000-4000-8000-0000000000d2', title: 'Linked one PR' });
const none = session({ id: '00000000-0000-4000-8000-0000000000d3', title: 'Linked none' });
const linked = { [two.id]: [pr(12), pr(7)], [one.id]: [pr(3)] };
const fixture = { sessions: [two, one, none], history: { [two.id]: [], [one.id]: [], [none.id]: [] }, pluginLinks: [artifactsReport({}), ...githubSaid(linked, {})] };

test("a session's PRs show as a mark on its row, counted, with the count in its tooltip, and a session without one has none", async ({ app, page }) => {
  await app.boot(fixture);
  const mark = row(page, two.title).locator('.pr-badge');
  await expect(mark).toHaveText('2');
  await expect(mark).toHaveAttribute('data-tooltip', '2 PRs linked to this session — click to list them');
  await expect(row(page, one.title).locator('.pr-badge')).toHaveAttribute('data-tooltip', '1 PR linked to this session — click to list them');
  await expect(row(page, none.title).locator('.pr-badge')).toBeHidden();
});

test('the mark lists the PRs by their number, oldest first, and opens the one picked, without opening the session', async ({ app, page }) => {
  await app.boot(fixture);
  await row(page, two.title).locator('.pr-badge').click();
  await expect(page.locator('.kebab-menu button .menu-item-label')).toHaveText(['#12', '#7']);
  await page.locator('.kebab-menu button', { hasText: '#7' }).click();
  expect(await app.calls('openExternal')).toEqual([['https://github.com/Acme/demo/pull/7']]);
  await expect(tab(page, two.title)).toHaveCount(0);
});

test('a PR whose page could not be opened says so, and why', async ({ app, page }) => {
  await app.boot(fixture);
  await row(page, two.title).locator('.pr-badge').click();
  await page.locator('.kebab-menu button', { hasText: '#7' }).click();
  expect(await app.calls('openExternal')).toEqual([['https://github.com/Acme/demo/pull/7']]);
  expect(await app.emit('onOpenFailed', 'https://github.com/Acme/demo/pull/7', 'spawn rundll32.exe ENOENT')).toBe(1);
  await expect(page.locator('#toast')).toHaveText(/Couldn't open https:\/\/github\.com\/Acme\/demo\/pull\/7: spawn rundll32\.exe ENOENT/);
});

test("a session's options list its PRs, from its row and from its tab, each opening its page", async ({ app, page }) => {
  await app.boot({ ...fixture, openSessions: [two.id] });
  await row(page, two.title).locator('.session-kebab').click();
  await page.locator('.kebab-menu button', { hasText: 'PRs (2)' }).click();
  await expect(page.locator('.kebab-menu.submenu button .menu-item-label')).toHaveText(['#12', '#7']);
  await page.locator('.kebab-menu.submenu button', { hasText: '#12' }).click();

  await tab(page, two.title).locator('.tab-kebab').click();
  await page.locator('.kebab-menu button', { hasText: 'PRs (2)' }).click();
  await expect(page.locator('.kebab-menu.submenu button .menu-item-label')).toHaveText(['#12', '#7']);
  await page.locator('.kebab-menu.submenu button', { hasText: '#7' }).click();
  expect(await app.calls('openExternal')).toEqual([['https://github.com/Acme/demo/pull/12'], ['https://github.com/Acme/demo/pull/7']]);
});

test('the options of a session without a PR have no PRs item', async ({ app, page }) => {
  await app.boot(fixture);
  await row(page, none.title).locator('.session-kebab').click();
  await expect(page.locator('.kebab-menu button', { hasText: 'Finished' })).toBeVisible();
  await expect(page.locator('.kebab-menu button', { hasText: /^PRs/ })).toHaveCount(0);
});

test("a PR the plugin's next run links shows on the row", async ({ app, page }) => {
  await app.boot(fixture);
  const mark = row(page, none.title).locator('.pr-badge');
  await expect(mark).toBeHidden();
  await app.emit('onPluginLinks', [artifactsReport({}), ...githubSaid({ ...linked, [none.id]: [pr(20)] }, {})]);
  await expect(mark).toHaveText('1');
});
