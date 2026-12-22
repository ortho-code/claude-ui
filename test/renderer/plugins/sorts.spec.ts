import * as path from 'node:path';
import { readPlugin } from '../../../packages/plugin-kit/src/testing';
import { expect, pickView, rows, session, test } from '../../../packages/plugin-kit/src/window';

// A view's section sorts by a plugin's sort, declared over its own moment field, and a plugin's mark adds a line among a row's states (docs/plugins.md § A sort).

const later = (): ReturnType<typeof readPlugin> => readPlugin(path.resolve(__dirname, '../../fixtures/plugins/acme/later'));
const soon = session({ id: '00000000-0000-4000-8000-0000000000b1', title: 'Back soon' });
const far = session({ id: '00000000-0000-4000-8000-0000000000b2', title: 'Back far' });
const whenever = session({ id: '00000000-0000-4000-8000-0000000000b3', title: 'Back whenever' });
const now = session({ id: '00000000-0000-4000-8000-0000000000b4', title: 'Not put off' });

test('a plugin read without problems declares its moment field, its sort and a view naming it', async () => {
  const read = await later();
  expect(read.problems).toEqual([]);
  expect(read.views.map((view) => view.id)).toEqual(['acme/later/later']);
});

test("a section sorts by a plugin's sort, the soonest first and the undated last, and each row says its plugin's state line", async ({ app, page }) => {
  const sessionData = { 'acme/later': { [far.id]: { later: true, due: 2_000 }, [whenever.id]: { later: true }, [soon.id]: { later: true, due: 1_000 } } };
  await app.boot({ plugins: [await later()], sessions: [whenever, far, now, soon], sessionData });
  await pickView(page, 'Later');
  await expect.poll(() => rows(page).locator('.card-title').allTextContents()).toEqual([soon.title, far.title, whenever.title]);
  await expect(rows(page).first()).toContainText('Back at 1000');
  await expect(rows(page).last()).toContainText('Back at whenever');
});
