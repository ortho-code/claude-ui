import { session, sorted } from '../support/fixture';
import { expect, test } from '../support/harness';
import { pickView, sortedTitles } from '../support/window';

// A query naming what a plugin not in force adds reads, holds of no session, and says why where the query shows (docs/plugins.md § Switching a plugin off, decision 0379).

const one = session({ id: '00000000-0000-4000-8000-0000000000e1', title: 'One' });
const two = session({ id: '00000000-0000-4000-8000-0000000000e2', title: 'Two' });
const WHY = 'it belongs to acme/notes, which is not in force: it is switched off in the settings.';
const setup = { sessions: [one, two], pluginsOff: ['acme/notes'] };

test('the filter reads such a name, finds no session, and says why under the field without marking it a mistake', async ({ app, page }) => {
  await app.boot(setup);
  await page.locator('#search').fill('has:acme/notes/note');
  await expect.poll(() => sortedTitles(page)).toEqual([]);
  await expect(page.locator('#query-problems li.query-idle')).toHaveText(`has:acme/notes/note holds of no session: ${WHY}`);
  await expect(page.locator('#search')).not.toHaveClass(/\bhas-problems\b/);
  await expect(page.locator('#sessions')).not.toHaveClass(/\bstale\b/);
  await page.locator('#search').fill('-has:acme/notes/note');
  await expect.poll(() => sortedTitles(page)).toEqual(sorted(one, two));
});

test("a view's section naming one is offered still, empty, and its heading says why", async ({ app, page }) => {
  const view = { id: 'noted', name: 'Noted', query: '', sections: [{ id: 'noted', name: 'With a note', query: 'has:acme/notes/note', sort: 'activity', lines: 'time' }, { id: 'rest', name: 'The rest', query: '', sort: 'activity', lines: 'time' }] };
  await app.boot({ ...setup, yourViews: [{ name: 'noted.jsonc', json: view }] });
  await pickView(page, 'Noted');
  const section = page.locator('.flat-section', { hasText: 'With a note' });
  await expect(section.locator('.flat-note')).toHaveText(`has:acme/notes/note holds of no session: ${WHY}`);
  await expect.poll(() => sortedTitles(page)).toEqual(sorted(one, two));
});

test("a view without sections naming one says why on the session list's note line", async ({ app, page }) => {
  const view = { id: 'noted', name: 'Noted', query: 'has:acme/notes/note OR -has:acme/notes/note', groupBy: 'none', sort: 'activity' };
  await app.boot({ ...setup, yourViews: [{ name: 'noted.jsonc', json: view }] });
  await pickView(page, 'Noted');
  await expect(page.locator('.panel-note', { hasText: 'The Noted view: has:acme/notes/note holds of no session' }).first()).toBeVisible();
  await expect.poll(() => sortedTitles(page)).toEqual(sorted(one, two));
});
