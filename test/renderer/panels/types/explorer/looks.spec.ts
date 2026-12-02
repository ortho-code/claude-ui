import type { Locator, Page } from '@playwright/test';
import type { DiffQuestion, DiffSummary } from '../../../../../src/shared/diff/types';
import type { PanelData } from '../../../../../src/shared/panels';
import { PROJECT, session } from '../../../support/fixture';
import { expect, test } from '../../../support/harness';
import { tab } from '../../../support/window';
import { here } from '../../layout/layout';
import { bootDiff, file, menuRows, note, pickFromScope, picksData, questionButton, rootRows, rows, scopeButton, summary } from './explorer';

// Each session has its own look in the Explorer: its folds, its question and its scope, kept with the panel; a session with none starts from the last pick made beside any.

const FIX = `${PROJECT}/.claude/worktrees/fix`;

/** A session working in the `fix` worktree, where the main checkout is one it changed nothing in. */
const worker = session({ id: '00000000-0000-4000-8000-0000000000f1', title: 'In a worktree', cwd: FIX, worktree: 'fix', checkouts: [{ root: FIX, at: '2026-12-02T08:00:00.000Z', gone: false, own: true }] });

/** Each question answered alike in both checkouts, so a pick changes only what the toolbar says. */
const answers = (root: string, branch: string): Record<DiffQuestion, DiffSummary> => ({ since: summary({ root, branch, files: [file(`${branch}.ts`)] }), unpushed: summary({ root, branch, files: [file(`${branch}.ts`)] }), uncommitted: summary({ root, branch, files: [file(`${branch}.ts`)] }) });

const boot = (app: Parameters<typeof bootDiff>[0], data?: PanelData): Promise<void> => bootDiff(app, answers(PROJECT, 'develop'), { also: worker, checkouts: { [FIX]: { diffs: answers(FIX, 'fix') } }, data });

/** Whether the root named `name` is open. */
const open = (page: Page, name: string): Locator => rootRows(page).filter({ hasText: name }).locator('.list-fold');

async function pickQuestion(page: Page, label: string): Promise<void> {
  await questionButton(page).click();
  await menuRows(page).filter({ hasText: label }).click();
}

test('a root folded by hand beside one session stays as that session left it, and as the other left it there', async ({ app, page }) => {
  await boot(app);
  await expect(open(page, 'demo')).toHaveAttribute('aria-expanded', 'true');
  await rootRows(page).filter({ hasText: 'demo' }).click();
  await expect(open(page, 'demo')).toHaveAttribute('aria-expanded', 'false');

  await tab(page, worker.title).click();
  await expect(rootRows(page).locator('.card-title')).toHaveText(['fix', 'demo']);
  await expect(open(page, 'demo')).toHaveAttribute('aria-expanded', 'false');
  await rootRows(page).filter({ hasText: 'demo' }).click();
  await expect(open(page, 'demo')).toHaveAttribute('aria-expanded', 'true');

  await tab(page, here.title).click();
  await expect(rootRows(page).locator('.card-title')).toHaveText(['demo']);
  await expect(open(page, 'demo')).toHaveAttribute('aria-expanded', 'false');
  await tab(page, worker.title).click();
  await expect(open(page, 'demo')).toHaveAttribute('aria-expanded', 'true');
});

test('a question picked beside one session stays with it, and a session with none starts from the last pick', async ({ app, page }) => {
  await boot(app);
  await pickQuestion(page, 'Uncommitted');
  await tab(page, worker.title).click();
  await expect(questionButton(page)).toHaveText('Uncommitted');
  await pickQuestion(page, 'Unpushed');
  await tab(page, here.title).click();
  await expect(questionButton(page)).toHaveText('Uncommitted');
  await tab(page, worker.title).click();
  await expect(questionButton(page)).toHaveText('Unpushed');
});

test('a session only looked at keeps its look when a pick beside another session changes the last pick', async ({ app, page }) => {
  await boot(app);
  await expect(questionButton(page)).toHaveText('Since branched');
  await tab(page, worker.title).click();
  await pickQuestion(page, 'Unpushed');
  await tab(page, here.title).click();
  await expect(questionButton(page)).toHaveText('Since branched');
});

test('the scope picked beside one session stays with it', async ({ app, page }) => {
  await boot(app, picksData({ looks: { [worker.id]: { question: 'since' } } }));
  await pickFromScope(page, 'This session');
  await tab(page, worker.title).click();
  await expect(scopeButton(page)).toHaveText('Changed');
  await expect(rootRows(page).locator('.card-title')).toHaveText(['fix', 'demo']);
  await tab(page, here.title).click();
  await expect(scopeButton(page)).toHaveText('This session');
});

test('a session’s kept look is the one it opens on, its folds included', async ({ app, page }) => {
  await boot(app, picksData({ question: 'since', looks: { [here.id]: { question: 'unpushed', folds: { changed: { [`${PROJECT}\n`]: true } } } } }));
  await expect(questionButton(page)).toHaveText('Unpushed');
  await expect(open(page, 'demo')).toHaveAttribute('aria-expanded', 'false');
  await tab(page, worker.title).click();
  await expect(questionButton(page)).toHaveText('Since branched');
});

test('a fold made by hand is kept with the session on show', async ({ app, page }) => {
  await boot(app);
  await rootRows(page).filter({ hasText: 'demo' }).click();
  await expect.poll(() => page.evaluate(() => window.__claudeUiFixture.panelData.changes.diff?.looks)).toEqual({ [here.id]: { question: 'since', folds: { changed: { [`${PROJECT}\n`]: true } } } });
});

test('a switch back to a session draws its last list at once, and reads it again behind it', async ({ app, page }) => {
  await boot(app);
  await expect(rows(page)).toHaveText(['Mdevelop.ts+1']);
  await tab(page, worker.title).click();
  await expect(rows(page)).toHaveText(['Mfix.ts+1']);
  await app.hold('diffSummary');
  const before = (await app.calls('diffSummary')).length;
  await tab(page, here.title).click();
  await expect(rows(page)).toHaveText(['Mdevelop.ts+1']);
  await expect.poll(async () => (await app.calls('diffSummary')).slice(before).map(([dir]) => dir)).toContain(PROJECT);
  await app.release('diffSummary');
});

test('a session shown for the first time lists nothing until its read lands, rather than the other session’s files', async ({ app, page }) => {
  await boot(app);
  await expect(rows(page)).toHaveText(['Mdevelop.ts+1']);
  await app.hold('diffSummary');
  await tab(page, worker.title).click();
  await expect(rows(page)).toHaveCount(0);
  await expect(note(page)).toHaveText('Counting the changed files…');
  await app.release('diffSummary');
  await expect(rows(page)).toHaveText(['Mfix.ts+1']);
});

test('a switch reads each root once, for the question of the session switched to', async ({ app, page }) => {
  await boot(app, picksData({ looks: { [worker.id]: { question: 'uncommitted' } } }));
  await expect(rows(page)).toHaveText(['Mdevelop.ts+1']);
  const before = (await app.calls('diffSummary')).length;
  await tab(page, worker.title).click();
  await expect(questionButton(page)).toHaveText('Uncommitted');
  await expect(rows(page)).toHaveText(['Mfix.ts+1']);
  const asked = (await app.calls('diffSummary')).slice(before);
  expect(asked.filter(([dir]) => dir === FIX)).toEqual([[FIX, 'uncommitted']]);
  expect(asked.filter(([, question]) => question !== 'uncommitted')).toEqual([]);
});

test('a switch asks for the session’s other checkouts beside the one it looks in, not after it', async ({ app, page }) => {
  await boot(app);
  await expect(rows(page)).toHaveText(['Mdevelop.ts+1']);
  await app.hold('diffSummary');
  const before = (await app.calls('diffSummary')).length;
  await tab(page, worker.title).click();
  await expect.poll(async () => (await app.calls('diffSummary')).slice(before).map(([dir]) => dir).sort()).toEqual([FIX, PROJECT].sort());
  await app.release('diffSummary');
  await expect(rows(page)).toHaveText(['Mfix.ts+1']);
});

test('a switch back lists nothing until its read lands where a checkout’s question changed meanwhile, rather than answers to the old one', async ({ app, page }) => {
  await boot(app);
  await expect(rows(page)).toHaveText(['Mdevelop.ts+1']);
  await tab(page, worker.title).click();
  await expect(rootRows(page).locator('.card-title')).toHaveText(['fix', 'demo']);
  await rootRows(page).nth(1).locator('.explorer-root-kebab').click();
  await menuRows(page).filter({ hasText: 'Uncommitted' }).click();
  await app.hold('diffSummary');
  await tab(page, here.title).click();
  await expect(rows(page)).toHaveCount(0);
  await expect(note(page)).toHaveText('Counting the changed files…');
  await app.release('diffSummary');
  await expect(rows(page)).toHaveText(['Mdevelop.ts+1']);
});

test('a session working in a subfolder of its checkout reads that checkout once', async ({ app, page }) => {
  await bootDiff(app, answers(PROJECT, 'develop'), { as: { cwd: `${PROJECT}/src` }, checkouts: { [`${PROJECT}/src`]: { diffs: answers(PROJECT, 'develop') } } });
  await expect(rows(page)).toHaveText(['Mdevelop.ts+1']);
  expect((await app.calls('diffSummary')).filter(([dir]) => dir === PROJECT || dir === `${PROJECT}/src`)).toHaveLength(1);
});
