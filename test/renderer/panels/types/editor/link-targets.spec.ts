import type { Page } from '@playwright/test';
import type { Exchange } from '../../../../../src/shared/types';
import { PROJECT } from '../../../support/fixture';
import { type App, expect, test } from '../../../support/harness';
import { goLive } from '../../../support/live';
import { tab } from '../../../support/window';
import { here } from '../../layout/layout';
import { bootDiff, editor, editorTabs, file, fileDiff, summary } from '../explorer/explorer';

// A link to a file that claude sends or writes in a reply, with no scheme or as a `file://` address, opens in the Editor, at the line or the markdown heading its fragment names.

const GUIDE = 'docs/guide.md';
/** A markdown file whose heading "Best practices not enforced by tools" is line 150, after a fenced block holding a line that only looks like that heading. */
const guideLines = Array.from({ length: 200 }, (_, at) => `line ${at + 1}`);
guideLines[9] = '```';
guideLines[10] = '## Best practices not enforced by tools';
guideLines[11] = '```';
guideLines[149] = '## Best practices not enforced by tools';
const guide = fileDiff(GUIDE, [], guideLines);
const listed = summary({ files: [file(GUIDE, { added: 0, deleted: 0 })] });

/** One request whose reply links to `target`, so the history has a link to press. */
const replyLinking = (target: string): Exchange[] => [
  { id: 'request-1', time: '2026-12-01T08:00:00.000Z', request: 'Where is it?', kind: 'typed', replaced: false, rewound: false, parts: [{ kind: 'text', id: 'reply-1', time: '2026-12-01T08:00:00.000Z', text: `See [the guide](${target}).` }] },
];

async function bootGuide(app: App, page: Page, history: Exchange[] = []): Promise<void> {
  await bootDiff(app, { since: listed }, { files: { [GUIDE]: guide }, diskFiles: [`${PROJECT}/${GUIDE}`], history });
  await goLive(page, app, tab(page, here.title));
}

/** Have claude send a link to `target` with hyperlinks on, at the top left of its screen, and press it. */
async function pressSentLink(page: Page, app: App, target: string): Promise<void> {
  expect(await app.emit('onTerminalData', 1, `\x1b[2J\x1b[H\x1b]8;;${target}\x07the guide\x1b]8;;\x07`)).toBe(1);
  const screen = (await page.locator('.term.active .xterm-screen').boundingBox())!;
  await page.mouse.move(screen.x + 4, screen.y + 4);
  await page.mouse.move(screen.x + 6, screen.y + 5);
  await page.mouse.click(screen.x + 6, screen.y + 5);
}

test('a link claude sends to a file’s heading, a path from the session’s folder, opens the Editor at that heading', async ({ app, page }) => {
  await bootGuide(app, page);
  await pressSentLink(page, app, `${GUIDE}#best-practices-not-enforced-by-tools`);
  await expect(editorTabs(page)).toHaveText(['guide.md']);
  await expect(editor(page).locator('[data-line="150"]')).toBeInViewport();
  expect(await app.calls('openExternal')).toEqual([]);
});

test('a link claude sends with a line fragment opens the Editor at that line', async ({ app, page }) => {
  await bootGuide(app, page);
  await pressSentLink(page, app, `${GUIDE}#L120`);
  await expect(editor(page).locator('[data-line="120"]')).toBeInViewport();
});

test('a link claude sends to a file that is not there says so, and opens nothing', async ({ app, page }) => {
  await bootGuide(app, page);
  await pressSentLink(page, app, 'docs/gone.md#a-heading');
  await expect(page.locator('#toast-message')).toHaveText("Couldn't open docs/gone.md#a-heading: no file there");
  await expect(editor(page)).toHaveCount(0);
  expect(await app.calls('openExternal')).toEqual([]);
});

test('a path claude prints with a heading after it opens the Editor at that heading', async ({ app, page }) => {
  await bootGuide(app, page);
  expect(await app.emit('onTerminalData', 1, `\x1b[2J\x1b[H${GUIDE}#best-practices-not-enforced-by-tools is the one`)).toBe(1);
  const screen = (await page.locator('.term.active .xterm-screen').boundingBox())!;
  await page.mouse.move(screen.x + 4, screen.y + 4);
  await page.mouse.move(screen.x + 6, screen.y + 5);
  await expect(page.locator('#tooltip')).toContainText('Open in the Editor');
  await page.mouse.click(screen.x + 6, screen.y + 5);
  await expect(editor(page).locator('[data-line="150"]')).toBeInViewport();
});

test('a link to a file’s heading in a reply in the history opens the Editor at that heading', async ({ app, page }) => {
  await bootGuide(app, page, replyLinking(`${GUIDE}#best-practices-not-enforced-by-tools`));
  await page.keyboard.press('Control+Shift+ArrowUp');
  await page.locator('.history').getByRole('link', { name: 'the guide' }).click();
  await expect(editorTabs(page)).toHaveText(['guide.md']);
  await expect(editor(page).locator('[data-line="150"]')).toBeInViewport();
  expect(await app.calls('openExternal')).toEqual([]);
});

test('a web link in a reply in the history still goes to the browser', async ({ app, page }) => {
  await bootGuide(app, page, replyLinking('https://example.com/guide'));
  await page.keyboard.press('Control+Shift+ArrowUp');
  await page.locator('.history').getByRole('link', { name: 'the guide' }).click();
  await expect.poll(() => app.calls('openExternal')).toEqual([['https://example.com/guide']]);
  await expect(editor(page)).toHaveCount(0);
});
