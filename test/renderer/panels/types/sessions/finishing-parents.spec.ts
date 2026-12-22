import type { Locator, Page } from '@playwright/test';
import type { TerminalLaunch } from '../../../../../src/shared/types';
import { defaultUi } from '../../../../../src/shared/config/defaults';
import { PROJECT, session, settingsFileWith, startingOn } from '../../../support/fixture';
import { type App, expect, parentKeeps, test } from '../../../support/harness';
import { PARENTS } from '../../../../../src/shared/plugins/parents';
import { menuItem, pickView, row, toastButton } from '../../../support/window';

// Finishing a parent finishes the piece of work: its unfinished children with it, asked first, and unfinishing the parent brings back what went with it (docs/architecture/session-list.md § Parents).
const research = session({ id: '00000000-0000-4000-8000-0000000000e1', title: 'Research' });
const plan = session({ id: '00000000-0000-4000-8000-0000000000e2', title: 'Plan' });
const review = session({ id: '00000000-0000-4000-8000-0000000000e3', title: 'Review' });
const fixture = {
  sessions: [research, plan, review],
  history: { [research.id]: [], [plan.id]: [], [review.id]: [] },
  groupState: { groups: [{ id: 'g-work', name: 'Work', repoRoot: PROJECT }], groupOf: { [research.id]: 'g-work', [plan.id]: 'g-work', [review.id]: 'g-work' }, parents: [research.id], parentOf: { [plan.id]: research.id, [review.id]: research.id } },
};
const NO_QUESTION = settingsFileWith('settings.json', { plugins: { [PARENTS]: { options: { ask: false } } } });

const question = (page: Page): Locator => page.locator('#confirm-message');

async function finishFromMenu(page: Page, title: string): Promise<void> {
  await row(page, title).locator('.session-kebab').click();
  await menuItem(page, 'Finished').click();
}

test('finishing a parent asks first, naming its sessions, and Finish all finishes them with it', async ({ app, page }) => {
  await app.boot({ ...fixture, ...startingOn('open') });
  await finishFromMenu(page, research.title);
  await expect(question(page)).toHaveText(`Finish "${research.title}" and its 2 sessions?`);
  await expect(page.locator('#confirm-detail')).toContainText(`With it: "${plan.title}", "${review.title}".`);
  await page.locator('#confirm-ok').click();
  await expect.poll(() => app.calls('finish')).toEqual([[[research.id, plan.id, review.id]]]);
  // Each child is kept as finished with its parent, so unfinishing the parent brings it back.
  await expect.poll(() => parentKeeps(app)).toEqual([
    [PARENTS, plan.id, { of: research.id, finishedWith: research.id }],
    [PARENTS, review.id, { of: research.id, finishedWith: research.id }],
  ]);
  await expect(page.locator('#toast')).toContainText(`Finished "${research.title}" and 2 sessions`);
  await expect(row(page, plan.title)).toHaveCount(0);
});

test('calling the question off finishes nothing', async ({ app, page }) => {
  await app.boot(fixture);
  await finishFromMenu(page, research.title);
  await page.locator('#confirm-cancel').click();
  expect(await app.calls('finish')).toEqual([]);
  await expect(row(page, plan.title)).toBeVisible();
});

test('with the question turned off, a parent finishes with its sessions at once', async ({ app, page }) => {
  await app.boot({ ...fixture, settings: NO_QUESTION });
  await finishFromMenu(page, research.title);
  await expect.poll(() => app.calls('finish')).toHaveLength(1);
  await expect(question(page)).toBeHidden();
});

test('the bar asks even with the question off when a child it would finish was not ticked, and names it', async ({ app, page }) => {
  await app.boot({ ...fixture, settings: NO_QUESTION });
  await row(page, research.title).locator('.session-kebab').click();
  await menuItem(page, 'Select…').click();
  await page.locator('#bulk-bar [data-act="finish"]').click();
  await expect(question(page)).toHaveText(`Finish "${research.title}" and its 2 sessions?`);
  await expect(page.locator('#confirm-detail')).toContainText(`Not ticked, and finished with its parent all the same: "${plan.title}", "${review.title}".`);
});

test('a child finishes on its own, and unfinishing the parent brings back only what finished with it', async ({ app, page }) => {
  await app.boot({ ...fixture, ...startingOn('open'), settings: NO_QUESTION });
  await finishFromMenu(page, review.title);
  await expect.poll(() => app.calls('finish')).toEqual([[[review.id]]]);
  await finishFromMenu(page, research.title);
  await expect.poll(() => app.calls('finish')).toHaveLength(2);

  await pickView(page, 'Done');
  await row(page, research.title).locator('.session-kebab').click();
  await menuItem(page, 'Unfinished').click();
  await pickView(page, 'Open');
  await expect(row(page, plan.title)).toBeVisible();
  await expect(row(page, review.title)).toHaveCount(0);
});

test("a parent's finished children are a line under it, which shows them as children and hides them again", async ({ app, page }) => {
  await app.boot({ ...fixture, ...startingOn('open'), finished: { [review.id]: 1 } });
  const line = page.locator('.finished-children');
  await expect(line).toHaveText('Finished 1');
  await expect(row(page, review.title)).toHaveCount(0);
  await line.click();
  await expect(row(page, review.title)).toHaveClass(/\bchild\b/);
  await line.click();
  await expect(row(page, review.title)).toHaveCount(0);
});

test('Everything draws a finished child as a child, with no line, also when the filter leaves the child out', async ({ app, page }) => {
  await app.boot({ ...fixture, finished: { [review.id]: 1 } });
  await pickView(page, 'Everything');
  await expect(row(page, review.title)).toHaveClass(/\bchild\b/);
  await expect(page.locator('.finished-children')).toHaveCount(0);
  await page.locator('#search').fill(research.title);
  await expect(row(page, review.title)).toHaveCount(0);
  await expect(row(page, research.title)).toBeVisible();
  await expect(page.locator('.finished-children')).toHaveCount(0);
});

test('a parent whose children are all finished keeps its line in sight, a fold left from before included', async ({ app, page }) => {
  // Its hub folds nothing with no unfinished child under it, so nothing could open the line again if the fold hid it.
  await app.boot({ ...fixture, ...startingOn('open'), finished: { [plan.id]: 1, [review.id]: 2 }, uiState: { ...defaultUi(), collapsedParents: [research.id] } });
  await expect(page.locator('.finished-children')).toHaveText('Finished 2');
});

test("calling the bar's question off leaves the rows ticked", async ({ app, page }) => {
  await app.boot(fixture);
  await row(page, research.title).locator('.session-kebab').click();
  await menuItem(page, 'Select…').click();
  await page.locator('#bulk-bar [data-act="finish"]').click();
  await page.locator('#confirm-cancel').click();
  await expect(page.locator('#bulk-line .bulk-count')).toHaveText('1 ticked');
});

/** Start `title`'s row and let claude print, so its tab is live: the stand-in numbers ptys from 1. */
async function startLive(page: Page, app: App, title: string): Promise<string> {
  await row(page, title).click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  expect(await app.emit('onTerminalData', 1, 'claude is here')).toBe(1);
  const [[, launch]] = (await app.calls('startTerminal')) as [string, TerminalLaunch][];
  return launch.tabToken ?? '';
}

test('with a child running, the toast waits for its claude to leave, then comes once with one Undo for all of it', async ({ app, page }) => {
  await app.boot({ ...fixture, settings: NO_QUESTION });
  await startLive(page, app, plan.title);
  await finishFromMenu(page, research.title);
  // Those with no claude are written at once; the running child waits for its claude.
  await expect.poll(() => app.calls('finish')).toEqual([[[research.id, review.id]]]);
  await expect(page.locator('#toast')).not.toContainText('Finished');

  await app.emit('onTerminalExit', 1, 0);
  await expect.poll(() => app.calls('finish')).toHaveLength(2);
  await expect(page.locator('#toast')).toContainText(`Finished "${research.title}" and 2 sessions`);
  await toastButton(page, 'Undo').click();
  await expect.poll(() => app.calls('unfinish')).toEqual([[[research.id, review.id, plan.id]]]);
});

test("a running child finished at its claude's exit, after its parent, still comes back when the parent is unfinished", async ({ app, page }) => {
  await app.boot({ ...fixture, ...startingOn('open'), settings: NO_QUESTION });
  await startLive(page, app, plan.title);
  await finishFromMenu(page, research.title);
  await app.emit('onTerminalExit', 1, 0);
  await expect.poll(() => app.calls('finish')).toHaveLength(2);
  await pickView(page, 'Done');
  await row(page, research.title).locator('.session-kebab').click();
  await menuItem(page, 'Unfinished').click();
  await expect.poll(() => app.calls('unfinish')).toEqual([[[research.id, plan.id, review.id]]]);
});

test('a running child whose finish is called off is left out, and the toast comes for the rest', async ({ app, page }) => {
  await app.boot({ ...fixture, settings: NO_QUESTION });
  const token = await startLive(page, app, plan.title);
  await finishFromMenu(page, research.title);
  await app.emit('onSessionStatus', plan.id, 'busy', token, 'UserPromptSubmit');
  await expect(page.locator('#toast')).toContainText(`Finished "${research.title}" and 1 session`);
  await expect(row(page, plan.title)).toBeVisible();
});

test("the finish's Undo brings the parent and its sessions back", async ({ app, page }) => {
  await app.boot({ ...fixture, settings: NO_QUESTION });
  await finishFromMenu(page, research.title);
  await toastButton(page, 'Undo').click();
  await expect.poll(() => app.calls('unfinish')).toEqual([[[research.id, plan.id, review.id]]]);
  await expect(row(page, plan.title)).toBeVisible();
});
