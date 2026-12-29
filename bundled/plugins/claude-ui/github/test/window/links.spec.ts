import type { PluginRead } from '@claude-ui/plugin-kit/testing';
import { expect, row, rowMark, session, tab, test, type ExperimentalBoot } from '@claude-ui/plugin-kit/window/experimental';
import { PR } from '../../session-links';
import { readPrPlugins, said } from '../said';

// A session's PRs are the links the plugin prints of it: its row carries a mark counting them, the mark lists them, and picking one opens its page.
let pullRequests: PluginRead;
let github: PluginRead;
test.beforeAll(async () => {
  ({ pullRequests, github } = await readPrPlugins());
});

const pr = (number: number): string => `https://github.com/acme/demo/pull/${number}`;
const two = session({ id: '00000000-0000-4000-8000-0000000000d1', title: 'Linked two PRs' });
const one = session({ id: '00000000-0000-4000-8000-0000000000d2', title: 'Linked one PR' });
const none = session({ id: '00000000-0000-4000-8000-0000000000d3', title: 'Linked none' });
const linked = { [two.id]: [pr(12), pr(7)], [one.id]: [pr(3)] };
const boot = (): ExperimentalBoot => ({ plugins: [pullRequests, github], runs: { [github.name]: said(linked, {}) }, sessions: [two, one, none], history: { [two.id]: [], [one.id]: [], [none.id]: [] } });

test("a session's PRs show as a mark on its row, counted, with the count in its tooltip, and a session without one has none", async ({ app, page }) => {
  await app.boot(boot());
  const mark = rowMark(page, two.title, PR);
  await expect(mark).toHaveText('2');
  await expect(mark).toHaveAttribute('data-tooltip', '2 PRs linked to this session — click to list them');
  await expect(rowMark(page, one.title, PR)).toHaveAttribute('data-tooltip', '1 PR linked to this session — click to list them');
  await expect(rowMark(page, none.title, PR)).toBeHidden();
});

test('the mark lists the PRs by their number, oldest first, and opens the one picked, without opening the session', async ({ app, page }) => {
  await app.boot(boot());
  await rowMark(page, two.title, PR).click();
  await expect(page.locator('.kebab-menu button .menu-item-label')).toHaveText(['#12', '#7']);
  await page.locator('.kebab-menu button', { hasText: '#7' }).click();
  expect(await app.calls('openExternal')).toEqual([[pr(7)]]);
  await expect(tab(page, two.title)).toHaveCount(0);
});

test('a PR whose page could not be opened says so, and why', async ({ app, page }) => {
  await app.boot(boot());
  await rowMark(page, two.title, PR).click();
  await page.locator('.kebab-menu button', { hasText: '#7' }).click();
  expect(await app.calls('openExternal')).toEqual([[pr(7)]]);
  expect(await app.emit('onOpenFailed', pr(7), 'spawn rundll32.exe ENOENT')).toBe(1);
  await expect(page.locator('#toast')).toHaveText(/Couldn't open https:\/\/github\.com\/acme\/demo\/pull\/7: spawn rundll32\.exe ENOENT/);
});

test("a session's options list its PRs, from its row and from its tab, each opening its page", async ({ app, page }) => {
  await app.boot({ ...boot(), openSessions: [two.id] });
  await row(page, two.title).locator('.session-kebab').click();
  await page.locator('.kebab-menu button', { hasText: 'PRs (2)' }).click();
  await expect(page.locator('.kebab-menu.submenu button .menu-item-label')).toHaveText(['#12', '#7']);
  await page.locator('.kebab-menu.submenu button', { hasText: '#12' }).click();

  await tab(page, two.title).locator('.tab-kebab').click();
  await page.locator('.kebab-menu button', { hasText: 'PRs (2)' }).click();
  await expect(page.locator('.kebab-menu.submenu button .menu-item-label')).toHaveText(['#12', '#7']);
  await page.locator('.kebab-menu.submenu button', { hasText: '#7' }).click();
  expect(await app.calls('openExternal')).toEqual([[pr(12)], [pr(7)]]);
});

test('the options of a session without a PR have no PRs item', async ({ app, page }) => {
  await app.boot(boot());
  await row(page, none.title).locator('.session-kebab').click();
  await expect(page.locator('.kebab-menu button', { hasText: 'Finished' })).toBeVisible();
  await expect(page.locator('.kebab-menu button', { hasText: /^PRs/ })).toHaveCount(0);
});

test("a PR the plugin's next run links shows on the row", async ({ app, page }) => {
  await app.boot(boot());
  const mark = rowMark(page, none.title, PR);
  await expect(mark).toBeHidden();
  await app.run(github, said({ ...linked, [none.id]: [pr(20)] }, {}));
  await expect(mark).toHaveText('1');
});

test(`has:${PR} keeps the sessions that link one, and the PR pill writes it`, async ({ app, page }) => {
  await app.boot(boot());
  await page.locator('#filter-toggle').click();
  await page.locator('.facet-pills').getByRole('button', { name: 'PR' }).click();
  await expect(page.locator('#search')).toHaveValue(`has:${PR}`);
  await expect(row(page, two.title)).toBeVisible();
  await expect(row(page, one.title)).toBeVisible();
  await expect(row(page, none.title)).toHaveCount(0);
});
