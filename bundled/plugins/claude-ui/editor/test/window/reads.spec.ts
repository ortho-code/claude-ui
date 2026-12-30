import { bootEditor, editorTabs, fileSentence, fromList } from './editor';
import { type ExperimentalApp, expect, file, fileDiff, PROJECT, summary, test } from '@ortho-code/claude-ui-plugin-kit/window/experimental';

// A file open in the Editor is read again when its checkout's working tree changes, on the watch the app keeps, or when anyone reads that checkout, against the commit its list now measures from; that comparison stays with its tab.

const POLL = 30_000;
const listed = summary({ files: [file('src/a.ts'), file('src/b.ts')] });
const files = Object.fromEntries(['a', 'b'].map((name) => [`src/${name}.ts`, fileDiff(`src/${name}.ts`, [{ old: 1, new: 1, rows: [`+${name} line`] }], [`${name} line`])]));
/** The commit each read of `src/a.ts` was taken against, in order. */
const againstOfA = async (app: ExperimentalApp): Promise<unknown[]> => (await app.calls('diffFile')).filter((call) => call[2] === 'src/a.ts').map((call) => call[1]);

test('a file read again against a newer commit keeps that commit when its tab is shown again', async ({ app, page }) => {
  await page.clock.install();
  await bootEditor(app, { since: listed }, { files, tree: 'clean' });
  await fromList(app, 0).press();
  await editorTabs(page).nth(0).locator('.tab-label').dblclick();
  await fromList(app, 1).press();
  await expect(editorTabs(page)).toHaveText(['a.ts', 'b.ts']);
  await editorTabs(page).nth(0).locator('.tab-label').click();
  await expect.poll(async () => (await againstOfA(app)).at(-1)).toBe('aaaaaaa');

  await page.evaluate(([dir, now]) => {
    window.__claudeUiFixture.diffs[dir].since = now;
    window.__claudeUiFixture.trees[dir] = 'committed';
  }, [PROJECT, summary({ against: 'bbbbbbb', files: listed.files })] as const);
  await page.clock.fastForward(POLL);
  await page.clock.fastForward(POLL);
  await expect.poll(async () => (await againstOfA(app)).at(-1)).toBe('bbbbbbb');

  await editorTabs(page).nth(1).locator('.tab-label').click();
  await expect(editorTabs(page).nth(1)).toHaveClass(/\bactive\b/);
  await editorTabs(page).nth(0).locator('.tab-label').click();
  await expect(editorTabs(page).nth(0)).toHaveClass(/\bactive\b/);
  await page.clock.fastForward(1_000);
  expect((await againstOfA(app)).at(-1)).toBe('bbbbbbb');
});

test('a file put back as it was while open says it has no changes, not that only whitespace changed', async ({ app, page }) => {
  await page.clock.install();
  const spaced = summary({ files: [file('src/a.ts', { added: 1, deleted: 1 })] });
  await bootEditor(app, { since: spaced }, { files, tree: 'edited', editor: { ignoreWs: true, changesOnly: true } });
  await fromList(app, 0).press();
  await expect(editorTabs(page)).toHaveText(['a.ts']);

  await page.evaluate(([dir, now, unchanged]) => {
    window.__claudeUiFixture.diffs[dir].since = now;
    window.__claudeUiFixture.fileDiffs[dir]['src/a.ts'] = unchanged;
    window.__claudeUiFixture.trees[dir] = 'reverted';
  }, [PROJECT, summary({ files: [] }), fileDiff('src/a.ts', [], ['a line'])] as const);
  await page.clock.fastForward(POLL);
  await page.clock.fastForward(POLL);
  await expect(fileSentence(page)).toHaveText('No changes against this base.');
});

test('a file open in the Editor is read again as soon as another plugin reads its checkout, without waiting for the watch', async ({ app, page }) => {
  await page.clock.install();
  await bootEditor(app, { since: listed }, { files, tree: 'clean' });
  await fromList(app, 0).press();
  await expect.poll(async () => (await againstOfA(app)).at(-1)).toBe('aaaaaaa');

  await page.evaluate(([dir, now]) => {
    window.__claudeUiFixture.diffs[dir].since = now;
    window.__claudeUiFixture.trees[dir] = 'committed';
  }, [PROJECT, summary({ against: 'bbbbbbb', files: listed.files })] as const);
  // Another plugin's read, as the Explorer makes one at a turn's end: through the app's one set of reads.
  await page.evaluate((dir) => window.claudeUi.readCheckout(dir, 'since'), PROJECT);
  await expect.poll(async () => (await againstOfA(app)).at(-1)).toBe('bbbbbbb');
});
