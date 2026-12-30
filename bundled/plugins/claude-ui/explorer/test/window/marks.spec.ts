import { bootDiff, file, opened, rows, showing, summary } from './explorer';
import { expect, PROJECT, test } from '@ortho-code/claude-ui-plugin-kit/window/experimental';

// The row of the file the opener of files says it shows is marked, as a press or a step of the opener changes it.

const listed = summary({ files: [file('src/a.ts'), file('package-lock.json', { generated: true }), file('src/b.ts')] });

test('a file pressed is marked, and the mark follows the file the opener says it shows', async ({ app, page }) => {
  await bootDiff(app, { since: listed });
  await rows(page).first().click();
  await expect(rows(page).first()).toHaveAttribute('aria-current', 'true');
  await showing(page, 'src/b.ts');
  await expect(rows(page).nth(2)).toHaveAttribute('aria-current', 'true');
  await expect(rows(page).first()).not.toHaveAttribute('aria-current', 'true');
});

test('a press hands the opener the file with how the list compares it: its checkout, its question, the commit it was read against, and the files a step goes through in the list’s order', async ({ app, page }) => {
  await bootDiff(app, { since: listed });
  await rows(page).nth(2).dblclick();
  await expect.poll(async () => (await opened(page)).at(-1)).toEqual({
    kind: 'file',
    path: `${PROJECT}/src/b.ts`,
    keep: true,
    spot: null,
    session: null,
    diff: { root: PROJECT, question: 'since', against: 'aaaaaaa', files: ['src/a.ts', 'package-lock.json', 'src/b.ts'].map((path) => ({ root: PROJECT, question: 'since', against: 'aaaaaaa', file: expect.objectContaining({ path }) })) },
  });
});
