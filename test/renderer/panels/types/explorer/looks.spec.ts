import type { Locator, Page } from '@playwright/test';
import type { DiffQuestion, DiffSummary } from '../../../../../src/shared/diff/types';
import type { PanelData } from '../../../../../src/shared/panels';
import { PROJECT, session } from '../../../support/fixture';
import { expect, test } from '../../../support/harness';
import { tab } from '../../../support/window';
import { here } from '../../layout/layout';
import { bootDiff, file, menuRows, pickFromScope, picksData, questionButton, rootRows, scopeButton, summary } from './explorer';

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
