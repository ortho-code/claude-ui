import { bootDiff, file, fileDiff, menuRows, opened, pickFromScope, picksData, rootRows, rows, scopeButton, showing, shownList, summary } from './explorer';
import { expect, PROJECT, session, tab, test } from '@ortho-code/claude-ui-plugin-kit/window/experimental';
import type { FileDiff } from '@ortho-code/claude-ui-plugin-kit/app';
import type { Page } from '@playwright/test';

// The Explorer shows one tree over the session's checkouts: the one it works in first, then the others it changed files in, then the repository's main checkout, folded, when it changed nothing there; each a row with its branch where that is not the folder's name and its count, its files inside an index line, and a jump to each.

const FIX = `${PROJECT}/.claude/worktrees/fix`;
const OLD = `${PROJECT}/.claude/worktrees/old`;
const AT = '2026-11-19T08:00:00.000Z';

/** Each file's diff in the two worktrees, by path. */
const inFix: Record<string, FileDiff> = { 'src/a.ts': fileDiff('src/a.ts', [{ old: 1, new: 1, rows: ['+a'] }], ['a']) };
const inOld: Record<string, FileDiff> = { 'src/b.ts': fileDiff('src/b.ts', [{ old: 1, new: 1, rows: ['+b'] }], ['b']) };

/** A session working in the `fix` worktree, which also changed files in `old`, and nothing in the main checkout. */
const inWorktrees = {
  as: {
    cwd: FIX,
    worktree: 'fix',
    checkouts: [
      { root: FIX, at: AT, gone: false, own: true },
      { root: OLD, at: AT, gone: false, own: false },
    ],
  },
  checkouts: {
    [FIX]: { diffs: { since: summary({ root: FIX, branch: 'fix', files: [file('src/a.ts')] }) }, files: inFix },
    [OLD]: { diffs: { since: summary({ root: OLD, branch: 'old', files: [file('src/b.ts'), file('src/c.ts')] }) }, files: inOld },
  },
};
/** The main checkout, where others changed three files. */
const main = summary({ root: PROJECT, branch: 'develop', files: [file('x.ts'), file('y.ts'), file('z.ts')] });

test('the session’s checkouts are roots in order, each with its count, the main one it changed nothing in last and folded', async ({ app, page }) => {
  await bootDiff(app, { since: main }, inWorktrees);
  await expect(rootRows(page).locator('.card-title')).toHaveText(['fix', 'old', 'demo']);
  await expect(rootRows(page).locator('.list-trail')).toHaveText(['1', '2', '3']);
  await expect(rootRows(page).nth(2).locator('.list-fold')).toHaveAttribute('aria-expanded', 'false');
  await expect(rows(page)).toHaveText(['Msrc/a.ts+1', 'Msrc/b.ts+1', 'Msrc/c.ts+1']);
  await rootRows(page).nth(2).click();
  await expect(rows(page)).toHaveCount(6);
});

test('the panel counts the files of the roots it opens with, not the folded main checkout’s', async ({ app, page }) => {
  await bootDiff(app, { since: main }, inWorktrees);
  await expect(rootRows(page)).toHaveCount(3);
  await expect(page.locator('.panel-count').first()).toHaveText('3');
});

test('a press hands the opener the files of every root to step through, in the list’s order, and the row of the next is marked once the opener shows it', async ({ app, page }) => {
  await bootDiff(app, { since: main }, inWorktrees);
  await rows(page).first().click();
  await expect.poll(async () => (await opened(page)).at(-1)?.diff?.files.length).toBe(3);
  const second = (await opened(page)).at(-1)!.diff!.files[1];
  expect(second.file.path).toBe('src/b.ts');
  await showing(page, second.file.path, second.root);
  await expect(rows(page).nth(1)).toHaveAttribute('aria-current', 'true');
});

test('a session in the main checkout has it alone as its root', async ({ app, page }) => {
  await bootDiff(app, { since: summary({ files: [file('src/a.ts')] }) });
  await expect(rootRows(page).locator('.card-title')).toHaveText(['demo']);
});

test('a checkout seen open for one session tab starts folded where another lists it as the main checkout it changed nothing in', async ({ app, page }) => {
  const worker = session({ id: '00000000-0000-4000-8000-0000000000f1', title: 'In a worktree', cwd: FIX, worktree: 'fix' });
  await bootDiff(app, { since: main }, { also: worker, checkouts: { [FIX]: inWorktrees.checkouts[FIX] } });
  await expect(rootRows(page).locator('.card-title')).toHaveText(['demo']);
  await expect(rootRows(page).first().locator('.list-fold')).toHaveAttribute('aria-expanded', 'true');
  await tab(page, worker.title).click();
  await expect(rootRows(page).locator('.card-title')).toHaveText(['fix', 'demo']);
  await expect(rootRows(page).nth(1).locator('.list-fold')).toHaveAttribute('aria-expanded', 'false');
});

test('a root’s branch follows its name only where it is not the folder’s own name', async ({ app, page }) => {
  await bootDiff(app, { since: main }, inWorktrees);
  await expect(rootRows(page).locator('.card-title')).toHaveText(['fix', 'old', 'demo']);
  await expect(rootRows(page).nth(0).locator('.explorer-branch')).toHaveCount(0);
  await expect(rootRows(page).nth(1).locator('.explorer-branch')).toHaveCount(0);
  await expect(rootRows(page).nth(2).locator('.explorer-branch')).toHaveText('develop');
});

test('a root’s files sit inside an index line, right under its row', async ({ app, page }) => {
  await bootDiff(app, { since: main }, inWorktrees);
  const blocks = shownList(page).locator('> .members-rail');
  await expect(blocks).toHaveCount(2);
  await expect(blocks.nth(1).locator('.list-row')).toHaveText(['Msrc/b.ts+1', 'Msrc/c.ts+1']);
  expect(await blocks.nth(1).evaluate((block) => block.previousElementSibling?.querySelector('.card-title')?.textContent)).toBe('old');
});

test('the jump lists each root with its count, and a press on one unfolds it and brings it into view', async ({ app, page }) => {
  await bootDiff(app, { since: main }, inWorktrees);
  const jump = page.getByRole('button', { name: 'Jump to a checkout' });
  await jump.click();
  await expect(page.locator('.kebab-menu button.menu-row')).toHaveText(['fix1', 'old2', 'demo3']);
  await page.locator('.kebab-menu button.menu-row').filter({ hasText: 'demo' }).click();
  await expect(rootRows(page).nth(2).locator('.list-fold')).toHaveAttribute('aria-expanded', 'true');
  await expect(rootRows(page).nth(2)).toBeInViewport();
});

test('a single root has no jump', async ({ app, page }) => {
  await bootDiff(app, { since: summary({ files: [file('src/a.ts')] }) });
  await expect(rootRows(page)).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Jump to a checkout' })).toBeHidden();
});

test('a long branch gives way before the root’s name does', async ({ app, page }) => {
  const night = `${PROJECT}/.claude/worktrees/renovate-opens-its-prs-at-night`;
  await bootDiff(app, { since: main }, {
    as: { cwd: night, worktree: 'renovate-opens-its-prs-at-night', checkouts: [{ root: night, at: AT, gone: false, own: true }] },
    checkouts: { [night]: { diffs: { since: summary({ root: night, branch: 'renovate/prs-at-night-and-a-good-many-more-words-to-cut', files: [file('renovate.json')] }) } } },
  });
  const first = rootRows(page).first();
  await expect(first.locator('.explorer-branch')).toBeVisible();
  const cut = (selector: string): Promise<boolean> => first.locator(selector).evaluate((el) => el.scrollWidth > el.clientWidth + 1);
  expect(await cut('.card-title')).toBe(false);
  expect(await cut('.explorer-branch-name')).toBe(true);
});

/** A session in a folder named `name` with branch `branch` out, set on its own to Unpushed, its Explorer `width` wide. */
async function bootOwnRow(app: Parameters<typeof bootDiff>[0], page: Page, name: string, branch: string, width: number): Promise<void> {
  const root = `${PROJECT}/${name}`;
  const read = summary({ root, branch, files: [file('readme.txt')] });
  await bootDiff(app, { since: main }, {
    as: { cwd: root, checkouts: [{ root, at: AT, gone: false, own: true }] },
    checkouts: { [root]: { diffs: { since: read, unpushed: read } } },
    data: picksData({ roots: { [root]: 'unpushed' } }),
  });
  await page.locator('.explorer-panel').evaluate((el, wide) => (el.style.width = `${wide}px`), width);
  await expect(rootRows(page).first().locator('.explorer-question')).toHaveText('Unpushed');
}

/** The left and right edges of `selector` in the first root's row. */
const edges = (page: Page, selector: string): Promise<{ left: number; right: number }> =>
  rootRows(page).first().locator(selector).evaluate((el) => {
    const { left, right } = el.getBoundingClientRect();
    return { left, right };
  });

test('in a wide panel a question set on its own sits right after a short branch, not out in the row', async ({ app, page }) => {
  await bootOwnRow(app, page, 'plugin', 'base', 700);
  const branch = await edges(page, '.explorer-branch-name');
  const question = await edges(page, '.explorer-question');
  expect(question.left - branch.right).toBeLessThanOrEqual(9);
});

test('beside a short name a long branch still takes no more than about half the row', async ({ app, page }) => {
  await bootOwnRow(app, page, 'plugin', 'renovate/prs-at-night-and-a-good-many-more-words-to-cut', 700);
  const row = await edges(page, '.list-line');
  const branch = await edges(page, '.explorer-branch');
  expect(branch.right - branch.left).toBeLessThanOrEqual((row.right - row.left) * 0.45 + 1);
  expect(await rootRows(page).first().locator('.explorer-branch-name').evaluate((el) => el.scrollWidth > el.clientWidth + 1)).toBe(true);
});

test('where the name leaves the branch no room, its mark stays whole beside a question set on its own, every part of the row centred on one line', async ({ app, page }) => {
  const plugin = `${PROJECT}/wp-content-plugins-wp-default-plugin`;
  const read = summary({ root: plugin, branch: 'base', files: [file('readme.txt')] });
  await bootDiff(app, { since: main }, {
    as: { cwd: plugin, checkouts: [{ root: plugin, at: AT, gone: false, own: true }] },
    checkouts: { [plugin]: { diffs: { since: read, unpushed: read } } },
    data: picksData({ roots: { [plugin]: 'unpushed' } }),
  });
  await page.locator('.explorer-panel').evaluate((el) => (el.style.width = '370px'));
  const row = rootRows(page).first();
  await expect(row.locator('.explorer-question')).toHaveText('Unpushed');
  const box = (selector: string): Promise<{ left: number; right: number; middle: number }> =>
    row.locator(selector).evaluate((el) => {
      const { left, right, top, bottom } = el.getBoundingClientRect();
      return { left, right, middle: (top + bottom) / 2 };
    });
  const [name, icon, question, count] = [await box('.card-title'), await box('.explorer-branch svg'), await box('.explorer-question'), await box('.list-trail')];
  expect(name.right).toBeLessThan(icon.left);
  expect(question.left - icon.right).toBeGreaterThanOrEqual(6);
  for (const [label, part] of [['icon', icon], ['question', question], ['count', count]] as const) expect(Math.abs(part.middle - name.middle), `${label} centred on the name`).toBeLessThanOrEqual(0.5);
});

test('with nothing to list, the roots stay whole above the note that says so', async ({ app, page }) => {
  await bootDiff(app, { since: summary({ files: [file('src/a.ts')] }), uncommitted: summary({ files: [] }) }, { data: picksData({ question: 'uncommitted' }) });
  await expect(page.locator('.explorer-note')).toHaveText('Nothing uncommitted.');
  const list = shownList(page);
  expect(await list.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  expect((await rootRows(page).first().boundingBox())!.height).toBeGreaterThan(18);
});

test('a folder no repository holds has the repositories inside it as its roots, counted, with no word of git’s refusal nor of one repository’s base', async ({ app, page }) => {
  const theme = `${PROJECT}/wp-content/themes/theme`;
  const plugin = `${PROJECT}/wp-content/plugins/plugin`;
  await bootDiff(app, {}, {
    as: { isRepo: false },
    nested: { [PROJECT]: [plugin, theme] },
    checkouts: {
      [plugin]: { diffs: { since: summary({ root: plugin, branch: 'main', files: [file('plugin.php')] }) } },
      [theme]: { diffs: { since: summary({ root: theme, branch: 'main', files: [file('style.css'), file('functions.php')] }) } },
    },
  });
  await expect(rootRows(page).locator('.card-title')).toHaveText(['wp-content/plugins/plugin', 'wp-content/themes/theme']);
  await expect(rootRows(page).locator('.list-trail')).toHaveText(['1', '2']);
  await expect(page.locator('.explorer-note')).not.toContainText('Git could not read');
  await expect(page.locator('.panel-count').first()).toHaveText('3');
  await expect(page.locator('.diff-base')).toHaveText('');
});

test('a repository inside the checkout comes after it, folded while it lists no change', async ({ app, page }) => {
  const clone = `${PROJECT}/libs/clone`;
  await bootDiff(app, { since: summary({ files: [file('src/a.ts')] }) }, {
    nested: { [PROJECT]: [clone] },
    checkouts: { [clone]: { diffs: { since: summary({ root: clone, branch: 'main', files: [] }) } } },
  });
  await expect(rootRows(page).locator('.card-title')).toHaveText(['demo', 'libs/clone']);
  await expect(rootRows(page).nth(1).locator('.list-fold')).toHaveAttribute('aria-expanded', 'false');
});

test('a scan main tells found other repositories inside the folder reads the roots again, with them, and one of another folder reads nothing', async ({ app, page }) => {
  const clone = `${PROJECT}/libs/clone`;
  await bootDiff(app, { since: summary({ files: [file('src/a.ts')] }) }, {
    checkouts: { [clone]: { diffs: { since: summary({ root: clone, branch: 'main', files: [] }) } } },
  });
  await expect(rootRows(page).locator('.card-title')).toHaveText(['demo']);
  await page.evaluate(([dir, found]) => (window.__claudeUiFixture.nested[dir] = [found]), [PROJECT, clone]);
  const asked = (await app.calls('knownRepositories')).length;
  expect(await app.emit('onRepositoriesFound', `${PROJECT}/elsewhere`)).toBe(1);
  await page.waitForTimeout(300);
  expect((await app.calls('knownRepositories')).length).toBe(asked);
  expect(await app.emit('onRepositoriesFound', PROJECT)).toBe(1);
  await expect(rootRows(page).locator('.card-title')).toHaveText(['demo', 'libs/clone']);
});

test('a folder main has not scanned is read without the repositories inside it, asks main to scan it, and shows them once the scan found them', async ({ app, page }) => {
  const clone = `${PROJECT}/libs/clone`;
  await bootDiff(app, { since: summary({ files: [file('src/a.ts')] }) }, {
    nested: { [PROJECT]: [clone] },
    unscanned: [PROJECT],
    checkouts: { [clone]: { diffs: { since: summary({ root: clone, branch: 'main', files: [] }) } } },
  });
  await expect(rootRows(page).locator('.card-title')).toHaveText(['demo']);
  await expect.poll(async () => (await app.calls('findRepositories')).at(-1)).toEqual([PROJECT]);
  await page.evaluate(() => (window.__claudeUiFixture.unscanned = []));
  expect(await app.emit('onRepositoriesFound', PROJECT)).toBe(1);
  await expect(rootRows(page).locator('.card-title')).toHaveText(['demo', 'libs/clone']);
});

test('Find repositories again, in the scope menu under every scope, asks main to scan the folder the panel looks in', async ({ app, page }) => {
  await bootDiff(app, { since: summary({ files: [file('src/a.ts')] }) });
  await expect(rootRows(page)).toHaveCount(1);
  await pickFromScope(page, 'Find repositories again');
  await expect.poll(async () => (await app.calls('findRepositories')).at(-1)).toEqual([PROJECT]);
  await pickFromScope(page, 'This session');
  await scopeButton(page).click();
  await expect(menuRows(page).last()).toHaveText('Find repositories again');
});

test('collapse all folds every root, and expand all, which it then offers, opens them all', async ({ app, page }) => {
  await bootDiff(app, { since: main }, inWorktrees);
  const explorer = page.locator('.explorer-panel');
  await explorer.getByRole('button', { name: 'Collapse all' }).click();
  for (const at of [0, 1, 2]) await expect(rootRows(page).nth(at).locator('.list-fold')).toHaveAttribute('aria-expanded', 'false');
  await expect(rows(page)).toHaveCount(0);
  await explorer.getByRole('button', { name: 'Expand all' }).click();
  for (const at of [0, 1, 2]) await expect(rootRows(page).nth(at).locator('.list-fold')).toHaveAttribute('aria-expanded', 'true');
  await expect(rows(page)).toHaveCount(6);
});

test('in the tree, collapse all folds the folders too, so a root opened after shows its folders folded', async ({ app, page }) => {
  await bootDiff(app, { since: main }, inWorktrees);
  await page.locator('.panel-header .panel-view').nth(1).click();
  await page.locator('.explorer-panel').getByRole('button', { name: 'Collapse all' }).click();
  await rootRows(page).nth(0).click();
  await expect(rows(page)).toHaveText(['src1']);
  await expect(rows(page).first().locator('.list-fold')).toHaveAttribute('aria-expanded', 'false');
});

test('collapse all is unavailable, saying why, while there is nothing to fold', async ({ app, page }) => {
  await bootDiff(app, {}, { as: { isRepo: false } });
  await expect(page.locator('.explorer-note')).toContainText('Git could not read');
  const fold = page.locator('.explorer-fold-all');
  await expect(fold).toHaveAttribute('aria-disabled', 'true');
  await expect(fold).toHaveAttribute('data-tooltip', 'Nothing to collapse.');
});

test('in a narrow panel the collapse-all and the jump stay on the line of the two menus, beside each other', async ({ app, page }) => {
  await bootDiff(app, { since: main }, inWorktrees);
  const jump = page.locator('.explorer-jump');
  await expect(jump).toBeVisible();
  await page.locator('.diff-toolbar').evaluate((el) => (el.style.width = '360px'));
  const top = async (selector: string): Promise<number> => page.locator(selector).evaluate((el) => Math.round(el.getBoundingClientRect().top + el.getBoundingClientRect().height / 2));
  const line = await top('.diff-question');
  expect(await top('.explorer-fold-all')).toBe(line);
  expect(await top('.explorer-jump')).toBe(line);
});

test('where only one of the two fits beside the menus, the collapse-all and the jump wrap together', async ({ app, page }) => {
  await bootDiff(app, { since: main }, inWorktrees);
  await expect(page.locator('.explorer-jump')).toBeVisible();
  await page.locator('.diff-toolbar').evaluate((el) => (el.style.width = '335px'));
  const top = async (selector: string): Promise<number> => page.locator(selector).evaluate((el) => Math.round(el.getBoundingClientRect().top));
  expect(await top('.explorer-fold-all')).toBeGreaterThan(await top('.diff-question'));
  expect(await top('.explorer-jump')).toBe(await top('.explorer-fold-all'));
});
