import path from 'node:path';
import type { HandedRecord } from '@ortho-code/claude-ui-plugin-kit';
import { readPlugin, runPlugin, type PluginRead, type RunResult } from '@ortho-code/claude-ui-plugin-kit/testing';
import { expect, HOME, row, rowMark, session, tab, test, type ExperimentalBoot } from '@ortho-code/claude-ui-plugin-kit/window/experimental';

// A session's artifacts are the pages it published: its row carries a mark counting them, the mark and the session's options list them, and picking one opens it in the Editor, or its button in the browser.
const DIR = path.resolve(__dirname, '../..');
/** The plugin's kind of link, by its full name. */
const ARTIFACT = 'claude-ui/artifacts/artifact';
let artifacts: PluginRead;
test.beforeAll(async () => {
  artifacts = await readPlugin(DIR);
});

interface Published {
  name: string;
  title: string;
  seq: number | null;
}

const url = (name: string): string => `https://claude.ai/artifact/${name}`;
const source = (name: string): string => `${HOME}/pad/${name}.html`;
/** A publish of `page` as the plugin is handed it, its result at `at`. */
const publish = (page: Published, index: number): HandedRecord => {
  const at = `2026-12-01T10:0${index}:00.000Z`;
  return { kind: 'tool', tool: 'Artifact', id: `publish-${page.name}`, at, input: { file_path: source(page.name) }, result: { error: false, value: { url: url(page.name), path: source(page.name), title: page.title, ...(page.seq === null ? {} : { seq: page.seq }) }, at } };
};
/** A run of the plugin handed each session's publishes, in the order they were made. */
const ran = (bySession: Record<string, readonly Published[]>): RunResult => runPlugin(artifacts, { sessions: Object.fromEntries(Object.entries(bySession).map(([id, pages]) => [id, pages.map(publish)])) });

const early: Published = { name: 'early', title: 'Early Page', seq: null };
const mockup: Published = { name: 'mockup', title: 'Panel Mockup', seq: 2 };
const single: Published = { name: 'single', title: 'Single Page', seq: 1 };
const two = session({ id: '00000000-0000-4000-8000-0000000000e1', title: 'Published two', goneFiles: [source(early.name)] });
const one = session({ id: '00000000-0000-4000-8000-0000000000e2', title: 'Published one' });
const none = session({ id: '00000000-0000-4000-8000-0000000000e3', title: 'Published none' });
const published = { [two.id]: [early, mockup], [one.id]: [single] };
const boot = (): ExperimentalBoot => ({ plugins: [artifacts], runs: { [artifacts.name]: ran(published) }, sessions: [two, one, none], history: { [two.id]: [], [one.id]: [], [none.id]: [] }, diskFiles: [source(mockup.name)] });
const menuLabels = '.kebab-menu:not(.submenu) .menu-item-label';

test("a session's artifacts show as a mark on its row, counted, with the count in its tooltip, and a session without one has none", async ({ app, page }) => {
  await app.boot(boot());
  const mark = rowMark(page, two.title, ARTIFACT);
  await expect(mark).toHaveText('2');
  await expect(mark).toHaveAttribute('data-tooltip', '2 artifacts published in this session — click to list them');
  await expect(rowMark(page, one.title, ARTIFACT)).toHaveAttribute('data-tooltip', '1 artifact published in this session — click to list them');
  await expect(rowMark(page, none.title, ARTIFACT)).toBeHidden();
});

test('the mark lists the artifacts by title and version, the one published last first, one whose source is gone quieter', async ({ app, page }) => {
  await app.boot(boot());
  await rowMark(page, two.title, ARTIFACT).click();
  await expect(page.locator(menuLabels)).toHaveText(['Panel Mockup · v2', 'Early Page']);
  await expect(page.locator(menuLabels).nth(0)).not.toHaveClass(/muted/);
  await expect(page.locator(menuLabels).nth(1)).toHaveClass(/muted/);
});

test("an artifact's button at the end of its item opens its page in the browser, without opening the session or the Editor", async ({ app, page }) => {
  await app.boot(boot());
  await rowMark(page, two.title, ARTIFACT).click();
  await page.locator('.menu-row-pair', { hasText: 'Panel Mockup' }).locator('.menu-trail').click();
  expect(await app.openedLinks()).toEqual([url(mockup.name)]);
  await expect(page.locator('.kebab-menu')).toHaveCount(0);
  await expect(tab(page, two.title)).toHaveCount(0);
  await expect(page.locator('.editor-view .panel-tabs .tab')).toHaveCount(0);
});

test('an artifact picked opens in the Editor as a kept tab named by its title and version, for the session tab on show', async ({ app, page }) => {
  await app.boot({ ...boot(), openSessions: [one.id], activeSession: one.id });
  await rowMark(page, two.title, ARTIFACT).click();
  await page.locator('.kebab-menu button', { hasText: 'Panel Mockup' }).click();
  const tabs = page.locator('.editor-view .panel-tabs .tab');
  await expect(tabs).toHaveText(['Panel Mockup · v2']);
  await expect(tabs.first()).not.toHaveClass(/preview/);
  await expect(page.locator('.editor-view iframe.page-frame')).toBeVisible();
  expect(await app.openedLinks()).toEqual([]);
});

test("a session's options list its artifacts, from its row and from its tab", async ({ app, page }) => {
  await app.boot({ ...boot(), openSessions: [two.id] });
  await row(page, two.title).locator('.session-kebab').click();
  await page.locator('.kebab-menu button', { hasText: 'Artifacts (2)' }).click();
  await expect(page.locator('.kebab-menu.submenu .menu-item-label')).toHaveText(['Panel Mockup · v2', 'Early Page']);
  await page.keyboard.press('Escape');
  await page.mouse.click(1, 1);

  await tab(page, two.title).locator('.tab-kebab').click();
  await page.locator('.kebab-menu button', { hasText: 'Artifacts (2)' }).click();
  await expect(page.locator('.kebab-menu.submenu .menu-item-label')).toHaveText(['Panel Mockup · v2', 'Early Page']);
});

test('an artifact the session publishes while the app runs shows on the row', async ({ app, page }) => {
  await app.boot(boot());
  const mark = rowMark(page, none.title, ARTIFACT);
  await expect(mark).toBeHidden();
  await app.run(artifacts, ran({ ...published, [none.id]: [{ name: 'late', title: 'Late Page', seq: 1 }] }));
  await expect(mark).toHaveText('1');
});

test(`has:${ARTIFACT} keeps the sessions that published one, and the Artifact pill writes it`, async ({ app, page }) => {
  await app.boot(boot());
  await page.locator('#filter-toggle').click();
  await page.locator('.facet-pills').getByRole('button', { name: 'Artifact' }).click();
  await expect(page.locator('#search')).toHaveValue(`has:${ARTIFACT}`);
  await expect(row(page, two.title)).toBeVisible();
  await expect(row(page, one.title)).toBeVisible();
  await expect(row(page, none.title)).toHaveCount(0);
});
