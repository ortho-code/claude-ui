import path from 'node:path';
import { readPlugin, type KeptLink, type RunResult } from '@ortho-code/claude-ui-plugin-kit/testing';
import { diffLines, editor, editorTabs } from './editor';
import { type ExperimentalApp, expect, fileDiff, HOME, rowMark, session, sessionFile, test } from '@ortho-code/claude-ui-plugin-kit/window/experimental';
import type { Locator, Page } from '@playwright/test';

// A link's page opens in the Editor as a tab of its own: its page in a sandboxed frame, from the file it is shown from, which main serves; or that file, as any file the session changed.

/** A plugin whose links are pages, `acme/pages`, and its kind of link, by its full name. */
const pages = readPlugin(path.resolve(__dirname, '../fixtures/acme/pages'));
const PAGE = 'acme/pages/page';

const SOURCE = `${HOME}/pad/mockup.html`;
const MOCKUP_URL = 'https://pages.acme.test/mockup';
const mockup: KeptLink = { kind: PAGE, key: MOCKUP_URL, label: 'Panel Mockup · v2', details: [], muted: false, opens: { url: MOCKUP_URL, page: { source: SOURCE, at: '2026-12-01T10:00:00.000Z', title: 'Panel Mockup', seq: 2 } }, role: null, settled: null };
const published = session({ id: '00000000-0000-4000-8000-0000000000f1', title: 'Wrote a mockup' });

/** What the plugin's run printed: the page, as a link of the session. */
const printed: RunResult = { links: { [published.id]: [mockup] }, known: {}, problem: null, next: null };

/** Boot with the session's tab on show, and open its page from its row's mark. */
async function openPage(app: ExperimentalApp, page: Page, fixture: object = {}): Promise<void> {
  await app.boot({ sessions: [published], history: { [published.id]: [] }, openSessions: [published.id], activeSession: published.id, diskFiles: [SOURCE], plugins: [await pages], runs: { 'acme/pages': printed }, ...fixture });
  await rowMark(page, published.title, PAGE).click();
  await page.locator('.kebab-menu button', { hasText: 'Panel Mockup' }).click();
}

const frame = (page: Page): Locator => editor(page).locator('iframe.page-frame');
const line = (page: Page): Locator => editor(page).locator('.page-line');
const shownAs = (page: Page, label: string): Locator => editor(page).locator(`.page-bar .panel-view[aria-label="${label}"]`);

test('its page shows in a frame whose scripts run with no way to the app, from the address main gives', async ({ app, page }) => {
  await openPage(app, page);
  await expect(editorTabs(page)).toHaveText(['Panel Mockup · v2']);
  await expect(frame(page)).toHaveAttribute('sandbox', 'allow-scripts');
  await expect(frame(page)).toHaveAttribute('src', 'claude-ui-page://fixture/mockup.html?at=1');
  await expect(shownAs(page, 'The page')).toHaveAttribute('aria-pressed', 'true');
  await expect(line(page)).toHaveText('');
});

test('a file changed since its link was given says the page may differ from the one at its address', async ({ app, page }) => {
  await openPage(app, page, { changedSources: [SOURCE] });
  await expect(line(page)).toHaveText('Its file changed since the link was given, so this may differ from the page at its address.');
});

test('a file no longer on disk says so, with a button that opens the page in the browser', async ({ app, page }) => {
  await openPage(app, page, { diskFiles: [] });
  await expect(frame(page)).toHaveCount(0);
  await expect(editor(page).locator('.page-note p')).toHaveText('The file it is shown from is no longer on disk.');
  await editor(page).locator('.page-note .pane-actions button', { hasText: 'Open in browser' }).click();
  expect(await app.openedLinks()).toEqual([MOCKUP_URL]);
});

test("the bar's button opens the page in the browser", async ({ app, page }) => {
  await openPage(app, page);
  await editor(page).locator('.page-outside').click();
  expect(await app.openedLinks()).toEqual([MOCKUP_URL]);
});

test('Source shows the file it is shown from with its changes since the session first changed it, and The page goes back to the frame', async ({ app, page }) => {
  await openPage(app, page, { sessionFiles: { [published.id]: { [SOURCE]: sessionFile(fileDiff(SOURCE, [{ old: 1, new: 1, rows: ['-<p>old</p>', '+<p>new</p>'] }], ['<p>new</p>']), 'created') } } });
  await shownAs(page, 'Its source file').click();
  await expect(frame(page)).toHaveCount(0);
  await expect(diffLines(page).filter({ hasText: '<p>new</p>' })).toHaveCount(1);
  await expect(editor(page).locator('.diff-file-mark')).toHaveText("Since this session's first edit");
  await shownAs(page, 'The page').click();
  await expect(frame(page)).toHaveAttribute('src', 'claude-ui-page://fixture/mockup.html?at=1');
});

test('the frame is kept while its file is unchanged, drawn again once it changes, and on Reload', async ({ app, page }) => {
  await openPage(app, page);
  await expect(frame(page)).toBeVisible();
  const marked = async (): Promise<boolean> => frame(page).evaluate((el) => (el as HTMLIFrameElement & { kept?: boolean }).kept === true);
  const mark = async (): Promise<void> => frame(page).evaluate((el) => void ((el as HTMLIFrameElement & { kept?: boolean }).kept = true));
  await mark();
  // A store change the Editor draws again for, which asks for the page again.
  await rowMark(page, published.title, PAGE).click();
  await page.locator('.kebab-menu button', { hasText: 'Panel Mockup' }).click();
  await expect.poll(marked).toBe(true);

  await page.evaluate((source) => void (window.__claudeUiFixture.fileTimes = { [source]: 2 }), SOURCE);
  await editor(page).locator('.page-bar button[aria-label="Reload"]').click();
  await expect(frame(page)).toHaveAttribute('src', 'claude-ui-page://fixture/mockup.html?at=2');
  await expect.poll(marked).toBe(false);
  await mark();
  await editor(page).locator('.page-bar button[aria-label="Reload"]').click();
  await expect.poll(marked).toBe(false);
});
