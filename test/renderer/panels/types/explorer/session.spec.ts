import { HOME, PROJECT, session } from '../../../support/fixture';
import { expect, test } from '../../../support/harness';
import { tab } from '../../../support/window';
import { here } from '../../layout/layout';
import { bootDiff, editorTabs, menuRows, note, panel, picksData, pickFromScope, questionButton, rootRows, rows, scopeButton, summary, touched } from './explorer';

// This session lists the files the session on show read or changed with claude's file tools, grouped by the Explorer's checkouts, the session's scratchpad and every other folder.

const SCRATCHPAD = `/tmp/claude-1000/-home-tester-projects-demo/${here.id}/scratchpad`;
const SHELL = 'A change made through a shell command is not listed.';

const files = [
  touched(`${HOME}/notes/plans/plan.md`),
  touched(`${PROJECT}/src/new.ts`, { wrote: 'created' }),
  touched(`${SCRATCHPAD}/probe.mjs`, { wrote: 'created' }),
  touched(`${PROJECT}/README.md`, { wrote: null, read: true }),
  touched(`${HOME}/notes/old.md`, { gone: true }),
];

test('lists the files grouped by checkout, then the scratchpad, then other folders, each changed file with its letter and each file only read quieter, saying "read"', async ({ app, page }) => {
  await bootDiff(app, { since: summary() }, { touched: files });
  await expect(scopeButton(page)).toHaveText('Changed');
  await pickFromScope(page, 'This session');
  await expect(scopeButton(page)).toHaveText('This session');
  await expect(rootRows(page)).toHaveText(['demo2', 'Scratchpad1', `${HOME}/notes2`]);
  await expect(rows(page)).toHaveText(['README.mdread', 'Asrc/new.ts', 'Aprobe.mjs', 'Dold.md', 'Mplans/plan.md']);
  await expect(rows(page).filter({ hasText: 'README.md' })).toHaveClass(/quiet/);
  await expect(rows(page).filter({ hasText: 'new.ts' })).not.toHaveClass(/quiet/);
  // The panel counts what the session changed, not what it only read.
  await expect(page.locator('.panel-header .panel-count')).toHaveText('4');
  await expect(note(page)).toBeHidden();
  await expect(questionButton(page)).toBeHidden();
  await scopeButton(page).click();
  await expect(page.locator('.kebab-menu')).toContainText(SHELL);
});

test('Files only read in the scope’s menu, ticked while they are listed, leaves them out and lists them again', async ({ app, page }) => {
  await bootDiff(app, { since: summary() }, { touched: files, data: picksData({ scope: 'session' }) });
  await scopeButton(page).click();
  await expect(menuRows(page).filter({ hasText: 'Files only read' }).locator('.menu-tick svg')).toHaveCount(1);
  await menuRows(page).filter({ hasText: 'Files only read' }).click();
  await expect(rows(page)).toHaveText(['Asrc/new.ts', 'Aprobe.mjs', 'Dold.md', 'Mplans/plan.md']);
  await scopeButton(page).click();
  await expect(menuRows(page).filter({ hasText: 'Files only read' }).locator('.menu-tick svg')).toHaveCount(0);
  await menuRows(page).filter({ hasText: 'Files only read' }).click();
  await expect(rows(page).filter({ hasText: 'README.md' })).toHaveCount(1);
});

test('the scope picked is kept, so the panel opens on it again, and Changed’s menu has no Files only read', async ({ app, page }) => {
  await bootDiff(app, { since: summary() }, { touched: files, data: picksData({ scope: 'session', readHidden: true }) });
  await expect(scopeButton(page)).toHaveText('This session');
  await expect(rows(page).filter({ hasText: 'README.md' })).toHaveCount(0);
  await pickFromScope(page, 'Changed');
  await expect(questionButton(page)).toBeVisible();
  await scopeButton(page).click();
  await expect(menuRows(page).filter({ hasText: 'Files only read' })).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.__claudeUiFixture.panelData.changes)).toEqual(expect.objectContaining({ entry: { question: 'since', readHidden: true }, bySession: { [here.id]: { question: 'since', readHidden: true } } }));
});

test("a press on a file outside every checkout opens it in the Editor, and its row is the one marked", async ({ app, page }) => {
  await bootDiff(app, { since: summary() }, { touched: files, data: picksData({ scope: 'session' }) });
  await rows(page).filter({ hasText: 'probe.mjs' }).click();
  await expect(editorTabs(page)).toHaveText(['probe.mjs']);
  await expect(rows(page).filter({ hasText: 'probe.mjs' })).toHaveClass(/picked/);
});

test("with a folder of its own, a switch to another session's tab lists that session's files", async ({ app, page }) => {
  const other = session({ id: '00000000-0000-4000-8000-0000000000f2', title: 'Beside it' });
  await bootDiff(app, { since: summary() }, { touched: files, also: other, alsoTouched: [touched(`${PROJECT}/other.ts`)], data: picksData({ scope: 'session' }), explorerOptions: { cwd: PROJECT } });
  await expect(rows(page).filter({ hasText: 'new.ts' })).toHaveCount(1);
  await tab(page, other.title).click();
  await expect(rows(page)).toHaveText(['Mother.ts']);
});

test('a file only read that is no longer on disk stays a file only read, its tooltip saying it is gone', async ({ app, page }) => {
  await bootDiff(app, { since: summary() }, { touched: [touched(`${PROJECT}/gone.md`, { wrote: null, read: true, gone: true })], data: picksData({ scope: 'session' }) });
  await expect(rows(page)).toHaveText(['gone.mdread']);
  await expect(rows(page).first()).toHaveClass(/quiet/);
  await expect(rows(page).first().locator('.card-title')).toHaveAttribute('title', `${PROJECT}/gone.md, no longer on disk`);
});

test('a session whose file tools touched nothing yet says so, and what is never listed', async ({ app, page }) => {
  await bootDiff(app, { since: summary() }, { data: picksData({ scope: 'session' }) });
  await expect(rootRows(page)).toHaveCount(0);
  await expect(note(page)).toHaveText(`No file read or changed with claude's file tools yet. ${SHELL}`);
  await expect(panel(page).locator('.explorer-files:visible')).toHaveCount(1);
});
