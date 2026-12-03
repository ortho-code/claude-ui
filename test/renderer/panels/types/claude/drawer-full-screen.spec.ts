import type { Locator, Page } from '@playwright/test';
import type { Exchange } from '../../../../../src/shared/types';
import { PROJECT, session } from '../../../support/fixture';
import { expect, test } from '../../../support/harness';
import { goLive } from '../../../support/live';
import { tab, tabBarFold } from '../../../support/window';
import { here } from '../../layout/layout';
import { bootDiff, editor, editorPanel, file, fileDiff, rows, summary } from '../explorer/explorer';

// The drawer's own full-screen button, in the head of what it shows, puts it over the whole window as a panel's full screen does, and anything that ends a panel's full screen ends it.

const GUIDE = 'docs/guide.md';
const listed = summary({ files: [file('src/a.ts'), file('src/b.ts'), file(GUIDE)] });
const files = {
  'src/a.ts': fileDiff('src/a.ts', [{ old: 1, new: 1, rows: ['+a line'] }], ['a line']),
  'src/b.ts': fileDiff('src/b.ts', [{ old: 1, new: 1, rows: ['+b line'] }], ['b line']),
  [GUIDE]: fileDiff(GUIDE, [], ['# Guide']),
};
/** One request whose reply links to a file, so the history has something to show and a link to press. */
const asked: Exchange[] = [
  { id: 'request-1', time: '2026-12-03T08:00:00.000Z', request: 'Where is it?', kind: 'typed', replaced: false, rewound: false, parts: [{ kind: 'text', id: 'reply-1', time: '2026-12-03T08:00:00.000Z', text: `See [the guide](${GUIDE}).` }] },
];

const sidebar = (page: Page): Locator => page.locator('#sidebar');
const drawer = (page: Page): Locator => page.locator('.drawer');
const fullScreenIn = (scope: Locator): Locator => scope.getByRole('button', { name: 'Full screen', exact: true });
const backIn = (scope: Locator): Locator => scope.getByRole('button', { name: 'Back to the drawer' });
const historyHead = (page: Page): Locator => page.locator('.history-head');

/** Whether the drawer covers the whole window, the terminal area's tab bar included. */
async function coversWindow(page: Page): Promise<boolean> {
  const box = (await drawer(page).boundingBox())!;
  const window = page.viewportSize()!;
  const tabBar = (await page.locator('.tabbar-row').boundingBox())!;
  return box.x <= 1 && box.y <= tabBar.y && Math.abs(box.x + box.width - window.width) <= 1 && Math.abs(box.y + box.height - window.height) <= 1;
}

test('Full screen in the Editor’s head puts the drawer over the whole window, and Back to the drawer puts it back beside claude', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files });
  await goLive(page, app, tab(page, here.title));
  await rows(page).nth(0).click();
  await expect(page.locator('.drawer-scrim')).toBeVisible();

  await fullScreenIn(editor(page)).click();
  await expect(sidebar(page)).toBeHidden();
  await expect.poll(() => coversWindow(page)).toBe(true);
  await expect(page.locator('.drawer-scrim')).toBeHidden();
  await expect(backIn(editor(page))).toHaveAttribute('aria-pressed', 'true');
  // Lit in the accent while pressed, as a panel's full-screen button is.
  const accent = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('span'));
    probe.style.color = 'var(--accent)';
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });
  await expect(backIn(editor(page))).toHaveCSS('color', accent);

  await backIn(editor(page)).click();
  await expect(sidebar(page)).toBeVisible();
  await expect(page.locator('.drawer-scrim')).toBeVisible();
  expect(await coversWindow(page)).toBe(false);
  await expect(fullScreenIn(editor(page))).toHaveAttribute('aria-pressed', 'false');
});

test('over the whole window nothing of the tab bar lies on top of the drawer, its fold chevron included', async ({ app, page }) => {
  // Two tabs in a group put the bar on two rows, which is when it offers its fold.
  const loose = session({ id: '00000000-0000-4000-8000-0000000000f1', title: 'Loose' });
  const grouped = session({ id: '00000000-0000-4000-8000-0000000000f2', title: 'Grouped' });
  await app.boot({
    sessions: [loose, grouped],
    activeProject: PROJECT,
    openSessions: [loose.id, grouped.id],
    activeSession: grouped.id,
    activeSessionByProject: { [PROJECT]: grouped.id },
    groupState: { groups: [{ id: 'g-review', name: 'Review', repoRoot: PROJECT }], groupOf: { [grouped.id]: 'g-review' } },
    history: { [loose.id]: [], [grouped.id]: asked },
  });
  await expect(tabBarFold(page)).toBeVisible();
  await goLive(page, app, tab(page, grouped.title));
  await page.locator('.history-bar').click();
  await fullScreenIn(historyHead(page)).click();
  await expect.poll(() => coversWindow(page)).toBe(true);
  const chevron = (await tabBarFold(page).boundingBox())!;
  const onTop = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('.drawer') !== null, [chevron.x + chevron.width / 2, chevron.y + chevron.height / 2] as const);
  expect(onTop).toBe(true);
});

test('closing the drawer gives the layout back, and the next file opens beside claude again', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files });
  await goLive(page, app, tab(page, here.title));
  await rows(page).nth(0).click();
  await fullScreenIn(editor(page)).click();
  await expect(sidebar(page)).toBeHidden();

  await page.keyboard.press('Escape');
  await expect(editor(page)).toBeHidden();
  await expect(sidebar(page)).toBeVisible();

  await rows(page).nth(1).click();
  await expect(page.locator('.drawer-scrim')).toBeVisible();
  await expect(fullScreenIn(editor(page))).toHaveAttribute('aria-pressed', 'false');
});

test('a switch to the history on the drawer’s rail keeps the whole window, and the history’s head brings the drawer back', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files, history: asked });
  await goLive(page, app, tab(page, here.title));
  await rows(page).nth(0).click();
  await fullScreenIn(editor(page)).click();
  await expect(sidebar(page)).toBeHidden();

  await drawer(page).locator('.panel-rail').getByRole('button', { name: /^History/ }).click();
  await expect(page.locator('.history')).toBeVisible();
  await expect(sidebar(page)).toBeHidden();
  await expect.poll(() => coversWindow(page)).toBe(true);

  await backIn(historyHead(page)).click();
  await expect(sidebar(page)).toBeVisible();
  await expect(page.locator('.history')).toBeVisible();
});

test('docked, the history’s head has no Full screen of the drawer’s', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files, history: asked });
  await goLive(page, app, tab(page, here.title));
  await page.keyboard.press('Control+Shift+ArrowUp');
  await expect(fullScreenIn(historyHead(page))).toBeVisible();
  await historyHead(page).getByRole('button', { name: 'Dock beside the session' }).click();
  await expect(historyHead(page).getByRole('button', { name: 'Undock' })).toBeVisible();
  await expect(fullScreenIn(historyHead(page))).toBeHidden();
});

test('a file opened from the full-screen history into the docked Editor gives the layout back, so the Editor is in sight', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files, diskFiles: [`${PROJECT}/${GUIDE}`], history: asked, editor: { docked: true } });
  await goLive(page, app, tab(page, here.title));
  await page.keyboard.press('Control+Shift+ArrowUp');
  await fullScreenIn(historyHead(page)).click();
  await expect(sidebar(page)).toBeHidden();

  await page.locator('.history').getByRole('link', { name: 'the guide' }).click();
  await expect(editorPanel(page).locator('.editor-view')).toBeVisible();
  await expect(sidebar(page)).toBeVisible();
  await expect(page.locator('.drawer.full')).toHaveCount(0);
});

test('from a full-screen terminal area, Back to the drawer leaves the terminal area filling the window', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files, history: asked });
  await goLive(page, app, tab(page, here.title));
  const areaButton = page.locator('.tabbar-end .full-screen-toggle');
  await areaButton.click();
  await expect(sidebar(page)).toBeHidden();
  await page.keyboard.press('Control+Shift+ArrowUp');

  await fullScreenIn(historyHead(page)).click();
  await expect.poll(() => coversWindow(page)).toBe(true);
  await backIn(historyHead(page)).click();
  await expect(sidebar(page)).toBeHidden();
  await expect(areaButton).toHaveAttribute('aria-label', 'Back to the layout');
  expect(await coversWindow(page)).toBe(false);
});

test('over a tab with no claude, the drawer’s Full screen still puts it over the whole window', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files });
  await rows(page).nth(0).click();
  await expect(drawer(page)).toHaveClass(/\bwhole\b/);
  await fullScreenIn(editor(page)).click();
  await expect(sidebar(page)).toBeHidden();
  await expect.poll(() => coversWindow(page)).toBe(true);
});
