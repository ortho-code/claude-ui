import { bootDiff, file, rows, summary } from './explorer';
import { expect, test } from '@ortho-code/claude-ui-plugin-kit/window/experimental';

// With no plugin that opens files, the Editor switched off among them, nothing opens a file, and the rest of the window goes on as it was: the Explorer lists, and a press on its rows does nothing.

const listed = summary({ files: [file('src/a.ts'), file('src/b.ts')] });

test('with no plugin that opens files, a press on a file in the Explorer opens nothing, marks nothing, and nothing fails', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { opener: false });
  await expect(rows(page)).toHaveCount(2);
  await rows(page).first().click();
  await rows(page).nth(1).dblclick();
  await expect(rows(page).first()).not.toHaveAttribute('aria-current', 'true');
  await expect(rows(page).nth(1)).not.toHaveAttribute('aria-current', 'true');
  await expect(page.locator('.drawer')).toBeHidden();
});
