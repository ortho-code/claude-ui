import type { Page } from '@playwright/test';
import type { PluginWindow } from '../../../src/shared/plugins/window';
import { session } from '../support/fixture';
import { expect, fixturePluginBase, test } from '../support/harness';
import { tab } from '../support/window';

// What a plugin's view of the session on show reads, and the place the terminal area holds for one view at a time (docs/plugins.md § A session view).

/** The viewer fixture plugin as main tells the window of it: window code alone, loaded as the window starts. */
const VIEWER: PluginWindow = { name: 'acme/viewer', title: 'Viewer', requires: [], revision: 'r1', base: fixturePluginBase('acme/viewer'), window: { entry: 'window.js', styles: [], api: 1, start: true }, opens: null, bundled: false, panelTypes: [], main: false, tokens: {}, marks: [] };

const COPY = { stamp: '1795440916583', at: 1795440916583, missing: 3 };
const split = session({ id: '00000000-0000-4000-8000-0000000000f1', title: 'Split session', supersededCopies: [COPY] });
const resting = session({ id: '00000000-0000-4000-8000-0000000000f2', title: 'Resting session' });

interface Told {
  refused: string | null;
  built: boolean;
  grew: number;
}
const told = (page: Page): Promise<Told> => page.evaluate(() => (window as unknown as { acmeViewer: Told }).acmeViewer);

test("a plugin's session view is refused while the app's history holds the place, and is never built", async ({ app, page }) => {
  await app.boot({ sessions: [split], pluginWindows: [VIEWER] });
  await expect.poll(async () => (await told(page)).refused).toBe('A session view is registered already.');
  expect((await told(page)).built).toBe(false);
  await expect(page.locator('.history-bar')).toHaveCount(1);
});

test("a plugin reads a session's older copies with the session", async ({ app, page }) => {
  await app.boot({ sessions: [split, resting], pluginWindows: [VIEWER] });
  await expect.poll(() => told(page)).not.toBeUndefined();
  expect(await page.evaluate((id) => (window as unknown as { acmeCopies: (id: string) => unknown }).acmeCopies(id), split.id)).toEqual([COPY]);
  expect(await page.evaluate((id) => (window as unknown as { acmeCopies: (id: string) => unknown }).acmeCopies(id), resting.id)).toEqual([]);
});

test('a plugin watching transcripts is told when a transcript changes on disk', async ({ app, page }) => {
  await app.boot({ sessions: [split], pluginWindows: [VIEWER] });
  await expect.poll(() => told(page)).not.toBeUndefined();
  const before = (await told(page)).grew;
  await app.listOnDisk([split]);
  await expect.poll(async () => (await told(page)).grew).toBe(before + 1);
});

test("a plugin shows a session's tab without starting claude in it", async ({ app, page }) => {
  await app.boot({ sessions: [split, resting], history: { [resting.id]: [] }, pluginWindows: [VIEWER] });
  await expect.poll(() => told(page)).not.toBeUndefined();
  await expect(tab(page, resting.title)).toHaveCount(0);
  await page.evaluate((id) => (window as unknown as { acmeShowTab: (id: string) => void }).acmeShowTab(id), resting.id);
  await expect(tab(page, resting.title)).toHaveClass(/\bactive\b/);
  await expect(page.locator('#term-placeholder')).toContainText(`“${resting.title}” isn’t running.`);
});

test('a plugin reads whether a session is finished with the session', async ({ app, page }) => {
  await app.boot({ sessions: [split, resting], finished: { [resting.id]: 1 }, pluginWindows: [VIEWER] });
  await expect.poll(() => told(page)).not.toBeUndefined();
  const finished = (id: string): Promise<unknown> => page.evaluate((each) => (window as unknown as { acmeFinished: (id: string) => unknown }).acmeFinished(each), id);
  expect(await finished(resting.id)).toBe(true);
  expect(await finished(split.id)).toBe(false);
});

test("a plugin opens a link as claude's terminal does: a web address in the browser, a file that is not there said so", async ({ app, page }) => {
  await app.boot({ sessions: [split], pluginWindows: [VIEWER] });
  await expect.poll(() => told(page)).not.toBeUndefined();
  const link = (url: string): Promise<void> => page.evaluate((each) => (window as unknown as { acmeLink: (link: string, folder: string) => void }).acmeLink(each, '/work/shop'), url);
  await link('https://example.com/page');
  await expect.poll(() => app.calls('openExternal')).toEqual([['https://example.com/page']]);
  await link('notes/missing.md');
  await expect(page.getByText("Couldn't open notes/missing.md: no file there")).toBeVisible();
});
