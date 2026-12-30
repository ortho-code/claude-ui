import { bootDiff, file, listing, menuRows, note, opened, panel, pickFromScope, picksData, questionButton, rootRows, rows, scopeButton, shownList, summary } from './explorer';
import { expect, here, PROJECT, test } from '@ortho-code/claude-ui-plugin-kit/window/experimental';
import type { Locator, Page } from '@playwright/test';

// All files lists every file of the Explorer's roots, a folder read only once it is opened, every folder starting folded, what git ignores quieter.

const listings = {
  [PROJECT]: listing(['.git/', 'node_modules/', 'src/', '.gitignore', 'README.md', 'debug.log'], { '.git': { ignored: true }, node_modules: { ignored: true }, 'debug.log': { ignored: true } }),
  [`${PROJECT}/src`]: listing(['lib/', 'main.ts']),
  [`${PROJECT}/src/lib`]: listing(['util.ts']),
  [`${PROJECT}/node_modules`]: listing(['left-pad/']),
};

/** The folders main was asked to list, in order, each with whether it was asked as inside an ignored folder. */
const listed = (app: { calls(name: 'listFolder'): Promise<unknown[][]> }): Promise<unknown[][]> => app.calls('listFolder');

/** The row of the folder or file named `name`. */
const row = (page: Page, name: string): Locator => rows(page).filter({ has: page.locator('.list-text', { hasText: new RegExp(`^${name.replace('.', '\\.')}$`) }) });

test('lists the root’s entries, folders first and folded, what git ignores quieter, with no count, reading only the root', async ({ app, page }) => {
  await bootDiff(app, { since: summary() }, { listings });
  await pickFromScope(page, 'All files');
  await expect(scopeButton(page)).toHaveText('All files');
  await expect(rootRows(page)).toHaveText(['demofeature']);
  await expect(rows(page)).toHaveText(['.git', 'node_modules', 'src', '.gitignore', 'debug.log', 'README.md']);
  await expect(row(page, 'node_modules')).toHaveClass(/quiet/);
  await expect(row(page, '.git')).toHaveClass(/quiet/);
  await expect(row(page, 'debug.log')).toHaveClass(/quiet/);
  await expect(row(page, 'src')).not.toHaveClass(/quiet/);
  await expect(row(page, 'src').locator('.list-fold')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.panel-header .panel-count')).toBeHidden();
  await expect(note(page)).toBeHidden();
  expect(await listed(app)).toEqual([[PROJECT, false]]);
});

test('a file Changed lists wears its letter for the question shown over the list, and a folder holding one a dot, folded or not', async ({ app, page }) => {
  await bootDiff(app, { since: summary({ files: [file('src/lib/util.ts'), file('README.md', { status: 'A' })] }), uncommitted: summary() }, { listings, data: picksData({ scope: 'all' }) });
  await expect(questionButton(page)).toBeVisible();
  await expect(row(page, 'README.md')).toHaveText('AREADME.md');
  await expect(row(page, 'src').locator('.explorer-change-dot')).toHaveCount(1);
  await expect(row(page, 'node_modules').locator('.explorer-change-dot')).toHaveCount(0);
  await row(page, 'src').click();
  await row(page, 'lib').click();
  await expect(row(page, 'src').locator('.explorer-change-dot')).toHaveCount(1);
  await expect(row(page, 'lib').locator('.explorer-change-dot')).toHaveCount(1);
  await expect(row(page, 'util.ts')).toHaveText('Mutil.ts');
  await expect(row(page, 'main.ts')).toHaveText('main.ts');
  await questionButton(page).click();
  await menuRows(page).filter({ hasText: 'Uncommitted' }).click();
  await expect(row(page, 'util.ts')).toHaveText('util.ts');
  await expect(row(page, 'src').locator('.explorer-change-dot')).toHaveCount(0);
});

test('a checkout set to its own question says so on its row, with the ⋮ it is picked from, as under Changed', async ({ app, page }) => {
  await bootDiff(app, { since: summary(), uncommitted: summary({ files: [file('README.md')] }) }, { listings, data: picksData({ scope: 'all', roots: { [PROJECT]: 'uncommitted' } }) });
  await expect(rootRows(page).locator('.explorer-question')).toHaveText('Uncommitted');
  await expect(row(page, 'README.md')).toHaveText('MREADME.md');
  await rootRows(page).locator('.explorer-root-kebab').click();
  await expect(menuRows(page).filter({ hasText: 'Follow the panel' })).toHaveCount(1);
});

test('a folder git lists whole as untracked, as it lists a repository inside the checkout, wears no dot of its own', async ({ app, page }) => {
  await bootDiff(app, { since: summary({ files: [file('node_modules/', { status: 'U' })] }) }, { listings, data: picksData({ scope: 'all' }) });
  await expect(rows(page)).toHaveCount(6);
  await expect(shownList(page).locator('.explorer-change-dot')).toHaveCount(0);
});

test('the header offers the flat list as unavailable while All files is on show, and the flat list again under Changed', async ({ app, page }) => {
  await bootDiff(app, { since: summary() }, { listings });
  const flat = page.locator('.panel-header .panel-view').first();
  await expect(flat).toHaveAttribute('aria-pressed', 'true');
  await pickFromScope(page, 'All files');
  await expect(flat).toHaveAttribute('aria-disabled', 'true');
  await expect(page.locator('.panel-header .panel-view').nth(1)).toHaveAttribute('aria-pressed', 'true');
  await pickFromScope(page, 'Changed');
  await expect(page.locator('.panel-header .panel-view').first()).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.panel-header .panel-view').first()).not.toHaveAttribute('aria-disabled', 'true');
});

test('a folder reads in a file’s colour, and only what git ignores reads quieter, a folder or a file', async ({ app, page }) => {
  await bootDiff(app, { since: summary() }, { listings, data: picksData({ scope: 'all' }) });
  const colour = (name: string): Promise<string> => row(page, name).locator('.card-title').evaluate((title) => getComputedStyle(title).color);
  const file = await colour('README.md');
  expect(await colour('src')).toBe(file);
  expect(await colour('node_modules')).not.toBe(file);
  expect(await colour('node_modules')).toBe(await colour('debug.log'));
});

test('opening a folder lists it, and a folder kept open inside it, and only those', async ({ app, page }) => {
  const look = { question: 'since' as const, scope: 'all' as const, folds: { all: { [`${PROJECT}\nsrc/lib`]: false } } };
  await bootDiff(app, { since: summary() }, { listings, data: picksData({ scope: 'all', looks: { [here.id]: look } }) });
  await expect(rows(page)).toHaveCount(6);
  await row(page, 'src').click();
  await expect(rows(page)).toHaveText(['.git', 'node_modules', 'src', 'lib', 'util.ts', 'main.ts', '.gitignore', 'debug.log', 'README.md']);
  // Which folders, not how often: a read the kept picks overtake just as it lists the root is followed by one that lists it again.
  const folders = new Set((await listed(app)).map(([dir]) => dir));
  expect([...folders]).toEqual([PROJECT, `${PROJECT}/src`, `${PROJECT}/src/lib`]);
});

test('a folder git ignores lists what it holds as ignored too, without asking git', async ({ app, page }) => {
  await bootDiff(app, { since: summary() }, { listings, data: picksData({ scope: 'all' }) });
  await row(page, 'node_modules').click();
  await expect(row(page, 'left-pad')).toHaveClass(/quiet/);
  expect((await listed(app)).at(-1)).toEqual([`${PROJECT}/node_modules`, true]);
});

test('a press on a file opens it through the openers, and its row is the one marked', async ({ app, page }) => {
  await bootDiff(app, { since: summary() }, { listings, data: picksData({ scope: 'all' }) });
  await row(page, 'README.md').click();
  await expect.poll(async () => (await opened(page)).map((each) => each.path)).toEqual([`${PROJECT}/README.md`]);
  await expect(row(page, 'README.md')).toHaveClass(/picked/);
});

test('a change main tells of a watched folder lists it again, and only the folders open are watched, none once another scope is on show', async ({ app, page }) => {
  await bootDiff(app, { since: summary() }, { listings, data: picksData({ scope: 'all' }) });
  await expect(rows(page)).toHaveCount(6);
  await expect.poll(async () => (await app.calls('watchFolders')).at(-1)).toEqual(['changes', [PROJECT]]);
  await page.evaluate((dir) => {
    const root = window.__claudeUiFixture.listings[dir];
    if (root.kind === 'listed') root.entries.push({ name: 'NEW.md', folder: false, ignored: false, link: null });
  }, PROJECT);
  expect(await app.emit('onFolderChanged', PROJECT)).toBe(1);
  await expect(row(page, 'NEW.md')).toHaveCount(1);
  await pickFromScope(page, 'Changed');
  await expect.poll(async () => (await app.calls('watchFolders')).at(-1)).toEqual(['changes', []]);
});

test('after its main code stopped and started again, it lists its folders again and asks main to watch them again', async ({ app, page }) => {
  await bootDiff(app, { since: summary() }, { listings, data: picksData({ scope: 'all' }) });
  await expect(rows(page)).toHaveCount(6);
  await expect.poll(async () => (await app.calls('watchFolders')).at(-1)).toEqual(['changes', [PROJECT]]);
  const watches = (await app.calls('watchFolders')).length;
  await page.evaluate((dir) => {
    const root = window.__claudeUiFixture.listings[dir];
    if (root.kind === 'listed') root.entries.push({ name: 'NEW.md', folder: false, ignored: false, link: null });
  }, PROJECT);
  expect(await app.emit('onPluginMainStopped', 'claude-ui/explorer', 'it crashed')).toBe(1);
  await expect(row(page, 'NEW.md')).toHaveCount(1);
  await expect.poll(async () => (await app.calls('watchFolders')).slice(watches)).toEqual([['changes', [PROJECT]]]);
});

test('main refusing its main code a new port after it stopped lists and watches nothing again', async ({ app, page }) => {
  await bootDiff(app, { since: summary() }, { listings, data: picksData({ scope: 'all' }) });
  await expect(rows(page)).toHaveCount(6);
  await expect.poll(async () => (await app.calls('watchFolders')).at(-1)).toEqual(['changes', [PROJECT]]);
  const watches = (await app.calls('watchFolders')).length;
  const lists = (await app.calls('listFolder')).length;
  await page.evaluate(() => window.__claudeUiFixture.refusedMains.push('claude-ui/explorer'));
  expect(await app.emit('onPluginMainStopped', 'claude-ui/explorer', 'it crashed')).toBe(1);
  await expect(page.locator('.panel-note').getByText(/claude-ui\/explorer's main code does not run/)).toBeVisible();
  await page.waitForTimeout(300);
  expect((await app.calls('watchFolders')).length).toBe(watches);
  expect((await app.calls('listFolder')).length).toBe(lists);
});

test('a listing that lands after another scope was picked starts no watch again', async ({ app, page }) => {
  await bootDiff(app, { since: summary() }, { listings, data: picksData({ scope: 'all' }) });
  await expect(rows(page)).toHaveCount(6);
  await app.hold('listFolder');
  await row(page, 'src').click();
  await pickFromScope(page, 'Changed');
  await expect.poll(async () => (await app.calls('watchFolders')).at(-1)).toEqual(['changes', []]);
  await app.release('listFolder');
  await expect.poll(async () => (await app.calls('listFolder')).length).toBeGreaterThan(1);
  await page.waitForTimeout(300);
  expect((await app.calls('watchFolders')).at(-1)).toEqual(['changes', []]);
});

test('draws a tree while the flat list is the default view of the other scopes', async ({ app, page }) => {
  await bootDiff(app, { since: summary() }, { listings, data: picksData({ scope: 'all' }) });
  await row(page, 'src').click();
  await expect(row(page, 'main.ts')).toHaveCount(1);
  await expect(shownList(page).locator('.explorer-folder-part')).toHaveCount(0);
});

test('says how many entries a folder holds past those listed', async ({ app, page }) => {
  await bootDiff(app, { since: summary() }, { listings: { [PROJECT]: listing(['a.ts'], {}, 1234) }, data: picksData({ scope: 'all' }) });
  await expect(rootRows(page)).toHaveText(['demofeature1,234 more not listed']);
});

test('a folder that cannot be read says so under the list', async ({ app, page }) => {
  await bootDiff(app, { since: summary() }, { data: picksData({ scope: 'all' }) });
  await expect(note(page)).toContainText('Could not read this folder: ENOENT');
  await expect(rootRows(page)).toHaveText(['demofeatureunreadable']);
  await expect(panel(page)).toBeVisible();
});
