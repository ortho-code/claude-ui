import { session, sorted } from '../support/fixture';
import { expect, test } from '../support/harness';
import { row, sortedTitles } from '../support/window';
import { JOTTER, JOTTER_FIELDS } from './jotter';

// A plugin's session field reads its part beside each session, as a value of `has:` and in the free words, from the window's first draw (docs/plugins.md § A session field).

const jotted = session({ id: '00000000-0000-4000-8000-0000000000d1', title: 'Jotted down' });
const plain = session({ id: '00000000-0000-4000-8000-0000000000d2', title: 'Nothing jotted' });
const blank = session({ id: '00000000-0000-4000-8000-0000000000d3', title: 'A blank jot' });
const everyone = [jotted, plain, blank];
const setup = { sessions: everyone, pluginWindows: [JOTTER], sessionFields: JOTTER_FIELDS, sessionData: { 'acme/jotter': { [jotted.id]: { text: 'waiting on the design review' }, [blank.id]: { text: '' } } } };

const typed = async (page: import('@playwright/test').Page, query: string): Promise<void> => {
  await page.locator('#search').fill(query);
};

test("has: names a plugin's session field by its full name, and it holds where the text it reads is there, not empty", async ({ app, page }) => {
  await app.boot(setup);
  await typed(page, 'has:acme/jotter/jot');
  await expect.poll(() => sortedTitles(page)).toEqual(sorted(jotted));
  await typed(page, '-has:acme/jotter/jot');
  await expect.poll(() => sortedTitles(page)).toEqual(sorted(plain, blank));
});

test("a session field reads while its plugin's window code is left out, as a restart after the window stopped responding leaves it", async ({ app, page }) => {
  await app.boot({ ...setup, pluginWindows: [] });
  await typed(page, 'has:acme/jotter/jot');
  await expect.poll(() => sortedTitles(page)).toEqual(sorted(jotted));
});

test('free words search the text a session field lets them', async ({ app, page }) => {
  await app.boot(setup);
  await typed(page, 'design');
  await expect.poll(() => sortedTitles(page)).toEqual(sorted(jotted));
});

test("the field's pill sits under Marks and writes its term, and the list follows a part kept after the start", async ({ app, page }) => {
  await app.boot(setup);
  await page.locator('#filter-toggle').click();
  const pill = page.locator('#acme--jotter--jot-filter');
  await expect(pill).toHaveText('Jotted');
  await expect(pill).toHaveAttribute('data-tooltip', 'Show only sessions with a jot');
  await expect(page.locator('#session-field-pills')).toContainText('Jotted');
  await pill.click();
  await expect(page.locator('#search')).toHaveValue('has:acme/jotter/jot');
  await expect.poll(() => sortedTitles(page)).toEqual(sorted(jotted));
  await app.emit('onPluginSessions', { parts: { 'acme/jotter': { [jotted.id]: { text: 'waiting on the design review' }, [plain.id]: { text: 'now this one' } } }, fields: JOTTER_FIELDS, holds: [], sorts: [], own: {}, groupings: [], nestings: [] });
  await expect.poll(() => sortedTitles(page)).toEqual(sorted(jotted, plain));
  await expect(row(page, plain.title)).toBeVisible();
});

test('a bare name of the field is a problem that names its full name', async ({ app, page }) => {
  await app.boot(setup);
  await typed(page, 'has:jot');
  await expect(page.locator('#query-problems')).toHaveText('jot is not a value of has:; it is acme/jotter/jot now.');
});
