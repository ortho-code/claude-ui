import { expect, test } from '../support/harness';
import { EDITOR_PLUGIN } from '../support/fixture';
import { bootDiff, editor, file, fileDiff, rows, summary } from '../panels/types/explorer/explorer';

// With the Editor switched off and no other plugin that opens files, nothing opens a file, and the rest of the window goes on as it was: the Explorer lists, and a press on its rows does nothing.

const listed = summary({ files: [file('src/a.ts'), file('src/b.ts')] });
const files = { 'src/a.ts': fileDiff('src/a.ts', [{ old: 1, new: 1, rows: ['+a line'] }], ['a line']) };

test('with the Editor switched off, a press on a file in the Explorer opens nothing, marks nothing, and nothing fails', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files, pluginsOff: [EDITOR_PLUGIN] });
  await expect(rows(page)).toHaveCount(2);
  await rows(page).first().click();
  await rows(page).nth(1).dblclick();
  await expect(rows(page).first()).not.toHaveAttribute('aria-current', 'true');
  await expect(rows(page).nth(1)).not.toHaveAttribute('aria-current', 'true');
  await expect(editor(page)).toHaveCount(0);
  await expect(page.locator('.drawer')).toBeHidden();
  expect(await app.calls('diffFile')).toEqual([]);
});
