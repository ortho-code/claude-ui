import { expect, test } from '../../../support/harness';
import { bootDiff, editor, file, fileDiff, rows, panel, summary } from './explorer';

// The row of the file the opener of files says it shows is marked, as a press, a step or a side of the Editor changes it; and a press opens the file in sight.

const listed = summary({ files: [file('src/a.ts'), file('package-lock.json', { generated: true }), file('src/b.ts')] });
const files = {
  'src/a.ts': fileDiff('src/a.ts', [{ old: 1, new: 1, rows: ['-a', '+a line'] }], ['a line']),
  'package-lock.json': fileDiff('package-lock.json', [{ old: 1, new: 1, rows: ['-x', '+y'] }], ['y']),
  'src/b.ts': fileDiff('src/b.ts', [{ old: 1, new: 1, rows: ['+b line'] }], ['b line']),
};

test('a file pressed is marked, and the mark follows the Editor as it steps into the next file, past a generated one', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files });
  await rows(page).first().click();
  await expect(rows(page).first()).toHaveAttribute('aria-current', 'true');
  await editor(page).locator('.diff-hunks').press('j');
  await expect(rows(page).nth(2)).toHaveAttribute('aria-current', 'true');
  await expect(rows(page).first()).not.toHaveAttribute('aria-current', 'true');
});

test('with the Editor split, the mark is on the file of the side last pressed', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files });
  await page.setViewportSize({ width: 1800, height: 900 });
  await rows(page).first().dblclick();
  await rows(page).nth(2).dblclick();
  await editor(page).locator('.panel-tabs .tab', { hasText: 'b.ts' }).click({ button: 'right' });
  await page.locator('.kebab-menu button.menu-row', { hasText: 'Move to the other side' }).click();
  const sides = editor(page).locator('.editor-group');
  await expect(sides).toHaveCount(2);
  await sides.nth(0).locator('.editor-body').click();
  await expect(rows(page).first()).toHaveAttribute('aria-current', 'true');
  await sides.nth(1).locator('.editor-body').click();
  await expect(rows(page).nth(2)).toHaveAttribute('aria-current', 'true');
});

test('a file pressed in a full-screen Explorer leaves full screen, so the drawer it opens in is in sight', async ({ app, page }) => {
  await bootDiff(app, { since: listed }, { files });
  await page.locator('.panel-content', { has: panel(page) }).getByRole('button', { name: 'Full screen' }).click();
  await expect(page.locator('#terminal-pane')).toBeHidden();
  await rows(page).first().click();
  await expect(page.locator('.drawer .editor-view')).toBeVisible();
});
