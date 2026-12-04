import { HOME, session } from '../../../../support/fixture';
import { expect, test } from '../../../../support/harness';
import { row, tab } from '../../../../support/window';
import { artifactsReport, type TestArtifact } from '../../../../../plugins';

// A session's artifacts come from the artifacts plugin, which the app ships (docs/architecture/sessions.md § Links): its row carries a mark counting them, the mark and the session's options list them, and picking one opens it in the Editor, or its button in the browser.
const artifact = (name: string, title: string, seq: number | null): TestArtifact => ({ url: `https://claude.ai/artifact/${name}`, title, seq, source: `${HOME}/pad/${name}.html`, at: '2026-12-01T10:00:00.000Z' });
const mockup = artifact('mockup', 'Panel Mockup', 2);
const early = artifact('early', 'Early Page', null);
const single = artifact('single', 'Single Page', 1);
const two = session({ id: '00000000-0000-4000-8000-0000000000e1', title: 'Published two', goneSources: [early.source] });
const one = session({ id: '00000000-0000-4000-8000-0000000000e2', title: 'Published one' });
const none = session({ id: '00000000-0000-4000-8000-0000000000e3', title: 'Published none' });
const published = { [two.id]: [mockup, early], [one.id]: [single] };
const fixture = { sessions: [two, one, none], history: { [two.id]: [], [one.id]: [], [none.id]: [] }, diskFiles: [mockup.source], pluginLinks: [artifactsReport(published)] };
const menuLabels = '.kebab-menu:not(.submenu) .menu-item-label';

test("a session's artifacts show as a mark on its row, counted, with the count in its tooltip, and a session without one has none", async ({ app, page }) => {
  await app.boot(fixture);
  const mark = row(page, two.title).locator('.artifact-badge');
  await expect(mark).toHaveText('2');
  await expect(mark).toHaveAttribute('data-tooltip', '2 artifacts published in this session — click to list them');
  await expect(row(page, one.title).locator('.artifact-badge')).toHaveAttribute('data-tooltip', '1 artifact published in this session — click to list them');
  await expect(row(page, none.title).locator('.artifact-badge')).toBeHidden();
});

test('the mark lists the artifacts by title and version, the one published last first, one whose source is gone quieter', async ({ app, page }) => {
  await app.boot(fixture);
  await row(page, two.title).locator('.artifact-badge').click();
  await expect(page.locator(menuLabels)).toHaveText(['Panel Mockup · v2', 'Early Page']);
  await expect(page.locator(menuLabels).nth(0)).not.toHaveClass(/muted/);
  await expect(page.locator(menuLabels).nth(1)).toHaveClass(/muted/);
});

test("an artifact's button at the end of its item opens its page in the browser, without opening the session or the Editor", async ({ app, page }) => {
  await app.boot(fixture);
  await row(page, two.title).locator('.artifact-badge').click();
  await page.locator('.menu-row-pair', { hasText: 'Panel Mockup' }).locator('.menu-trail').click();
  expect(await app.calls('openExternal')).toEqual([[mockup.url]]);
  await expect(page.locator('.kebab-menu')).toHaveCount(0);
  await expect(tab(page, two.title)).toHaveCount(0);
  await expect(page.locator('.editor-view .panel-tabs .tab')).toHaveCount(0);
});

test('an artifact picked opens in the Editor as a kept tab named by its title and version, for the session tab on show', async ({ app, page }) => {
  await app.boot({ ...fixture, openSessions: [one.id], activeSession: one.id });
  await row(page, two.title).locator('.artifact-badge').click();
  await page.locator('.kebab-menu button', { hasText: 'Panel Mockup' }).click();
  const tabs = page.locator('.editor-view .panel-tabs .tab');
  await expect(tabs).toHaveText(['Panel Mockup · v2']);
  await expect(tabs.first()).not.toHaveClass(/preview/);
  expect(await app.calls('openExternal')).toEqual([]);
});

test('with no session tab on show, an artifact picked opens in the Editor all the same', async ({ app, page }) => {
  await app.boot(fixture);
  await row(page, two.title).locator('.artifact-badge').click();
  await page.locator('.kebab-menu button', { hasText: 'Panel Mockup' }).click();
  await expect(page.locator('.editor-view .panel-tabs .tab')).toHaveText(['Panel Mockup · v2']);
  await expect(page.locator('.editor-view iframe.artifact-frame')).toBeVisible();
  expect(await app.calls('openExternal')).toEqual([]);
});

test("a session's options list its artifacts, from its row and from its tab", async ({ app, page }) => {
  await app.boot({ ...fixture, openSessions: [two.id] });
  await row(page, two.title).locator('.session-kebab').click();
  await page.locator('.kebab-menu button', { hasText: 'Artifacts (2)' }).click();
  await expect(page.locator('.kebab-menu.submenu .menu-item-label')).toHaveText(['Panel Mockup · v2', 'Early Page']);
  await page.keyboard.press('Escape');
  await page.mouse.click(1, 1);

  await tab(page, two.title).locator('.tab-kebab').click();
  await page.locator('.kebab-menu button', { hasText: 'Artifacts (2)' }).click();
  await expect(page.locator('.kebab-menu.submenu .menu-item-label')).toHaveText(['Panel Mockup · v2', 'Early Page']);
});

test('the options of a session without an artifact have no Artifacts item', async ({ app, page }) => {
  await app.boot(fixture);
  await row(page, none.title).locator('.session-kebab').click();
  await expect(page.locator('.kebab-menu button', { hasText: 'Finished' })).toBeVisible();
  await expect(page.locator('.kebab-menu button', { hasText: /^Artifacts/ })).toHaveCount(0);
});

test('an artifact the session publishes while the app runs shows on the row', async ({ app, page }) => {
  await app.boot(fixture);
  const mark = row(page, none.title).locator('.artifact-badge');
  await expect(mark).toBeHidden();
  await app.emit('onPluginLinks', [artifactsReport({ ...published, [none.id]: [artifact('late', 'Late Page', 1)] })]);
  await expect(mark).toHaveText('1');
});

test('has:artifact keeps the sessions that published one', async ({ app, page }) => {
  await app.boot(fixture);
  await page.locator('#search').fill('has:artifact');
  await expect(row(page, two.title)).toBeVisible();
  await expect(row(page, one.title)).toBeVisible();
  await expect(row(page, none.title)).toHaveCount(0);
});

test('the Artifact pill writes has:artifact', async ({ app, page }) => {
  await app.boot(fixture);
  await page.locator('#filter-toggle').click();
  await page.locator('.facet-pills').getByRole('button', { name: 'Artifact' }).click();
  await expect(page.locator('#search')).toHaveValue('has:artifact');
  await expect(row(page, none.title)).toHaveCount(0);
});
