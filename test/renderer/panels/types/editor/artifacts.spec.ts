import type { Locator, Page } from '@playwright/test';
import { artifactsReport, type TestArtifact } from '../../../../plugins';
import { HOME, session } from '../../../support/fixture';
import { type App, expect, test } from '../../../support/harness';
import { row } from '../../../support/window';
import { diffLines, editor, editorTabs, fileDiff, sessionFile } from '../explorer/explorer';

// An artifact opens in the Editor as a tab of its own: its page in a sandboxed frame, from the file it was published from, which main serves; or that file, as any file the session changed.

const SOURCE = `${HOME}/pad/mockup.html`;
const mockup: TestArtifact = { url: 'https://claude.ai/artifact/mockup', title: 'Panel Mockup', seq: 2, source: SOURCE, at: '2026-12-01T10:00:00.000Z' };
const published = session({ id: '00000000-0000-4000-8000-0000000000f1', title: 'Published a mockup' });

/** Boot with the session's tab on show, and open its artifact from its row's mark. */
async function openArtifact(app: App, page: Page, fixture: object = {}): Promise<void> {
  await app.boot({ sessions: [published], history: { [published.id]: [] }, openSessions: [published.id], activeSession: published.id, diskFiles: [SOURCE], pluginLinks: [artifactsReport({ [published.id]: [mockup] })], ...fixture });
  await row(page, published.title).locator('.artifact-badge').click();
  await page.locator('.kebab-menu button', { hasText: 'Panel Mockup' }).click();
}

const frame = (page: Page): Locator => editor(page).locator('iframe.artifact-frame');
const line = (page: Page): Locator => editor(page).locator('.artifact-line');
const shownAs = (page: Page, label: string): Locator => editor(page).locator(`.artifact-bar .panel-view[aria-label="${label}"]`);

test('its page shows in a frame whose scripts run with no way to the app, from the address main gives', async ({ app, page }) => {
  await openArtifact(app, page);
  await expect(editorTabs(page)).toHaveText(['Panel Mockup · v2']);
  await expect(frame(page)).toHaveAttribute('sandbox', 'allow-scripts');
  await expect(frame(page)).toHaveAttribute('src', 'claude-ui-artifact://fixture/mockup.html?at=1');
  await expect(shownAs(page, 'The page')).toHaveAttribute('aria-pressed', 'true');
  await expect(line(page)).toHaveText('');
});

test('a source changed since the publish says the page may differ from the one on claude.ai', async ({ app, page }) => {
  await openArtifact(app, page, { changedSources: [SOURCE] });
  await expect(line(page)).toHaveText('Changed since it was published, so this may differ from the page on claude.ai.');
});

test('a source no longer on disk says so, with a button that opens the page in the browser', async ({ app, page }) => {
  await openArtifact(app, page, { diskFiles: [] });
  await expect(frame(page)).toHaveCount(0);
  await expect(editor(page).locator('.artifact-note p')).toHaveText('The file it was published from is no longer on disk.');
  await editor(page).locator('.artifact-note .pane-actions button', { hasText: 'Open in browser' }).click();
  expect(await app.calls('openExternal')).toEqual([[mockup.url]]);
});

test("the bar's button opens the page in the browser", async ({ app, page }) => {
  await openArtifact(app, page);
  await editor(page).locator('.artifact-outside').click();
  expect(await app.calls('openExternal')).toEqual([[mockup.url]]);
});

test('Source shows the file it was published from with its changes since the session first changed it, and The page goes back to the frame', async ({ app, page }) => {
  await openArtifact(app, page, { sessionFiles: { [published.id]: { [SOURCE]: sessionFile(fileDiff(SOURCE, [{ old: 1, new: 1, rows: ['-<p>old</p>', '+<p>new</p>'] }], ['<p>new</p>']), 'created') } } });
  await shownAs(page, 'Its source file').click();
  await expect(frame(page)).toHaveCount(0);
  await expect(diffLines(page).filter({ hasText: '<p>new</p>' })).toHaveCount(1);
  await expect(editor(page).locator('.diff-file-mark')).toHaveText("Since this session's first edit");
  await shownAs(page, 'The page').click();
  await expect(frame(page)).toHaveAttribute('src', 'claude-ui-artifact://fixture/mockup.html?at=1');
});

test('the frame is kept while its file is unchanged, drawn again once it changes, and on Reload', async ({ app, page }) => {
  await openArtifact(app, page);
  await expect(frame(page)).toBeVisible();
  const marked = async (): Promise<boolean> => frame(page).evaluate((el) => (el as HTMLIFrameElement & { kept?: boolean }).kept === true);
  const mark = async (): Promise<void> => frame(page).evaluate((el) => void ((el as HTMLIFrameElement & { kept?: boolean }).kept = true));
  await mark();
  // A store change the Editor draws again for, which asks for the page again.
  await row(page, published.title).locator('.artifact-badge').click();
  await page.locator('.kebab-menu button', { hasText: 'Panel Mockup' }).click();
  await expect.poll(marked).toBe(true);

  await page.evaluate((source) => void (window.__claudeUiFixture.fileTimes = { [source]: 2 }), SOURCE);
  await editor(page).locator('.artifact-bar button[aria-label="Reload"]').click();
  await expect(frame(page)).toHaveAttribute('src', 'claude-ui-artifact://fixture/mockup.html?at=2');
  await expect.poll(marked).toBe(false);
  await mark();
  await editor(page).locator('.artifact-bar button[aria-label="Reload"]').click();
  await expect.poll(marked).toBe(false);
});
