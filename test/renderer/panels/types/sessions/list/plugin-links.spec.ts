import type { KindManifest } from '../../../../../../src/shared/plugins/contract';
import type { PluginLinks, StoredLink } from '../../../../../../src/shared/plugins/stored-link';
import type { NeedsYouType } from '../../../../../../src/shared/status/needs-you';
import { HOME, session } from '../../../../support/fixture';
import { expect, test } from '../../../../support/harness';
import { row } from '../../../../support/window';
import { kindManifest, pluginReport } from '../../../../../plugins';
import { ticketsNeedsYou, ticketsReport } from '../../../../../tickets';
import { editor, editorTabs } from '../../../../../../bundled/plugins/claude-ui/editor/test/window/editor';
import { fileDiff, sessionFile } from '../../../../support/diffs';

// A plugin's kind of link is drawn as the app's own are (docs/architecture/sessions.md § Links): a mark counting a session's links, a list of them from the mark and the session's options, a pill under Links, and `has:`; its kinds come and go with what main tells of the plugins.
/** The kind of the plugin `acme/todo`, by its full name, as main tells of it. */
const TODO = 'acme/todo/todo';
const todo: KindManifest = kindManifest(TODO, { one: 'todo item', many: 'todo items', how: 'named in your todo list', menu: 'Todo items', has: 'is named by a todo item', pill: { words: 'Todo', tooltip: 'Show only sessions a todo item names' } });
const item = (key: string, label: string, more: Partial<StoredLink> = {}): StoredLink => ({ kind: TODO, key, label, details: [], muted: false, opens: { url: `https://todo.example/${key}` }, role: null, settled: null, ...more });

const two = session({ id: '00000000-0000-4000-8000-0000000000f1', title: 'Named twice' });
const none = session({ id: '00000000-0000-4000-8000-0000000000f2', title: 'Named nowhere' });
const items = [item('review', 'Review the plugin contract', { details: ['from 2026-12-04'] }), item('done', 'Ship phase 1', { muted: true })];
/** What main tells of the plugins: the one the app ships, then the todo plugin. */
const plugins = (links: StoredLink[] = items): PluginLinks[] => [ticketsReport({}), pluginReport('acme/todo', [todo], { [two.id]: links })];
const fixture = { sessions: [two, none], history: { [two.id]: [], [none.id]: [] }, pluginLinks: plugins() };
const menuLabels = '.kebab-menu:not(.submenu) .menu-item-label';

test("a plugin's links show as a mark on the row, counted, with its words in the tooltip, and a session without one has none", async ({ app, page }) => {
  await app.boot(fixture);
  const mark = row(page, two.title).locator('.acme--todo--todo-badge');
  await expect(mark).toHaveText('2');
  await expect(mark).toHaveAttribute('data-tooltip', '2 todo items named in your todo list — click to list them');
  await expect(row(page, none.title).locator('.acme--todo--todo-badge')).toBeHidden();
});

test("the mark lists a plugin's links with what it says of each, quieter where it says so, and a press opens one's page", async ({ app, page }) => {
  await app.boot(fixture);
  await row(page, two.title).locator('.acme--todo--todo-badge').click();
  await expect(page.locator(menuLabels)).toHaveText(['Review the plugin contract', 'Ship phase 1']);
  await expect(page.locator('.kebab-menu .menu-item-detail')).toHaveText(['from 2026-12-04']);
  await expect(page.locator(menuLabels).nth(1)).toHaveClass(/muted/);
  await page.locator('.kebab-menu button', { hasText: 'Review the plugin contract' }).click();
  expect(await app.calls('openExternal')).toEqual([['https://todo.example/review']]);
});

/** A file outside any checkout, longer than the Editor shows at once, and a link of the todo plugin opening it at its line 150, out of sight until the Editor scrolls to it. */
const TODO_FILE = `${HOME}/notes/TODO.md`;
const todoFile = sessionFile(fileDiff(TODO_FILE, [], Array.from({ length: 200 }, (_, at) => `line ${at + 1}`)), 'unwritten');
const fileItem = item('file', 'Write the plugin docs', { opens: { file: TODO_FILE, line: 150 } });

test("a link opening a file opens it in the Editor at its line, for the link's own session, with no browser at its end", async ({ app, page }) => {
  await app.boot({ ...fixture, pluginLinks: plugins([fileItem]), sessionFiles: { [two.id]: { [TODO_FILE]: todoFile } }, diskFiles: [TODO_FILE] });
  await row(page, two.title).locator('.acme--todo--todo-badge').click();
  await expect(page.locator('.menu-row-pair', { hasText: 'Write the plugin docs' }).locator('.menu-trail')).toHaveCount(0);
  await page.locator('.kebab-menu button', { hasText: 'Write the plugin docs' }).click();
  await expect(editorTabs(page)).toHaveText(['TODO.md']);
  await expect(editor(page).locator('[data-line="150"]')).toBeInViewport();
  expect(await app.calls('openExternal')).toEqual([]);
});

test('a link opening a file that was gone at the listing reads quieter', async ({ app, page }) => {
  await app.boot({ ...fixture, sessions: [{ ...two, goneFiles: [TODO_FILE] }, none], pluginLinks: plugins([fileItem, item('page', 'A page')]) });
  await row(page, two.title).locator('.acme--todo--todo-badge').click();
  await expect(page.locator(menuLabels)).toHaveText(['Write the plugin docs', 'A page']);
  await expect(page.locator(menuLabels).nth(0)).toHaveClass(/muted/);
  await expect(page.locator(menuLabels).nth(1)).not.toHaveClass(/muted/);
});

test("a session's options list its links of a plugin's kind under the kind's own item", async ({ app, page }) => {
  await app.boot(fixture);
  await row(page, two.title).locator('.session-kebab').click();
  await page.locator('.kebab-menu button', { hasText: 'Todo items (2)' }).click();
  await expect(page.locator('.kebab-menu.submenu .menu-item-label')).toHaveText(['Review the plugin contract', 'Ship phase 1']);
});

test("a plugin's kind has a pill under Links, in the plugins' order, writing its has: term", async ({ app, page }) => {
  await app.boot(fixture);
  await page.locator('#filter-toggle').click();
  await expect(page.locator('#link-pills button')).toHaveText(['Ticket', 'Page', 'Todo']);
  await page.locator('#link-pills').getByRole('button', { name: 'Todo' }).click();
  await expect(page.locator('#search')).toHaveValue(`has:${TODO}`);
  await expect(row(page, two.title)).toBeVisible();
  await expect(row(page, none.title)).toHaveCount(0);
});

test("has: names a plugin's kind, in the query and in its help", async ({ app, page }) => {
  await app.boot(fixture);
  await page.locator('#search').fill(`has:${TODO}`);
  await expect(row(page, two.title)).toBeVisible();
  await expect(row(page, none.title)).toHaveCount(0);
  await page.locator('#filter-toggle').click();
  await page.locator('#filters-card #query-help > summary').click();
  const has = page.locator('#filters-card #query-help tr', { has: page.locator('code', { hasText: /^has:$/ }) });
  await expect(has.locator('.query-help-value').filter({ hasText: /^acme\/todo\/todo$/ })).toHaveCount(1);
});

/** The todo kind with a field of its own, and what its plugin knows of the first item: blocked, and called otherwise than the session's link says. */
const stated: KindManifest = { ...todo, fields: [{ name: 'state', words: 'is in that state', values: [{ value: 'open', words: 'still to do', tokens: false }, { value: 'blocked', words: 'waits on something', tokens: false }] }] };
const knowing = (state: string): PluginLinks[] => [ticketsReport({}), pluginReport('acme/todo', [stated], { [two.id]: items }, { known: { [TODO]: {review: { label: 'Review the contract, again', facts: { state: [state] } } } } })];

test("a plugin's declared field finds the sessions by what it knows of their links, says so in the help, and follows what it next knows", async ({ app, page }) => {
  await app.boot({ ...fixture, pluginLinks: knowing('blocked') });
  await page.locator('#search').fill(`${TODO}.state:blocked`);
  await expect(row(page, two.title)).toBeVisible();
  await expect(row(page, none.title)).toHaveCount(0);

  await page.locator('#filter-toggle').click();
  await page.locator('#filters-card #query-help > summary').click();
  const field = page.locator('#filters-card #query-help tr', { has: page.locator('code', { hasText: /^acme\/todo\/todo\.state:$/ }) });
  await expect(field.locator('.query-help-value')).toHaveText(['open', 'blocked']);

  await app.emit('onPluginLinks', knowing('open'));
  await expect(row(page, two.title)).toHaveCount(0);
});

/** The todo kind coloured by its rules: blocked is danger, yours by a type no needs-you file names, so for every role; done is muted. */
const ruled: KindManifest = {
  ...stated,
  standing: [
    { when: `${TODO}.state:blocked`, words: 'blocked', counted: 'blocked', tone: 'danger', type: 'todo.blocked' },
    { when: `${TODO}.state:open`, words: 'still to do', counted: 'to do', tone: 'normal', type: null },
  ],
};
const ruling = (problem: string | null = null): PluginLinks[] => [
  ticketsReport({}),
  pluginReport('acme/todo', [ruled], { [two.id]: items }, { problem, known: { [TODO]: {review: { facts: { state: ['blocked'] }, details: [{ standing: true }, { text: 'since', at: '2026-11-10T08:30:00Z' }] }, done: { facts: { state: ['open'] } } } } }),
];

test("a plugin's kind with rules inks its mark by the strongest of its links and each link's dot, with the rule's words under it", async ({ app, page }) => {
  await app.boot({ ...fixture, pluginLinks: ruling() });
  const mark = row(page, two.title).locator('.acme--todo--todo-badge');
  await expect(mark).toHaveClass('menu-badge acme--todo--todo-badge link-ink tone-danger');
  await expect(mark).toHaveAttribute('data-tooltip', '2 todo items named in your todo list — 1 blocked — click to list them');
  await mark.click();
  await expect(page.locator('.kebab-menu .nudge')).toHaveClass(['nudge link-dot link-ink tone-danger', 'nudge link-dot link-ink tone-normal']);
  await expect(page.locator('.kebab-menu .menu-item-detail').first()).toHaveText(/^blocked · since /);
});

test("a plugin's kind with rules says on its mark why its plugin cannot tell", async ({ app, page }) => {
  await app.boot({ ...fixture, pluginLinks: ruling('the list could not be read') });
  const mark = row(page, two.title).locator('.acme--todo--todo-badge');
  await expect(mark).toHaveClass('menu-badge acme--todo--todo-badge link-ink tone-normal');
  await expect(mark).toHaveAttribute('data-tooltip', '2 todo items named in your todo list — no status: the list could not be read — click to list them');
});

/** A needs-you type of the todo kind's own, as main joins a plugin's types to the app's: a todo item turning blocked marks the sessions naming it. */
const BLOCKED: NeedsYouType = { id: 'todo.blocked', label: 'Todo item blocked', category: 'back-to-work', enabled: true, of: TODO, when: `${TODO}.state:blocked`, from: null, roles: null, settles: 'stops-matching', says: 'blocked' };
const stating = (state: string): PluginLinks[] => [ticketsReport({}), pluginReport('acme/todo', [stated], { [two.id]: items }, { known: { [TODO]: {review: { facts: { state: [state] } } } } })];

test("a plugin's needs-you type marks a session once its link starts to match, naming the link by its label and what changed", async ({ app, page }) => {
  const registry = ticketsNeedsYou();
  await app.boot({ ...fixture, pluginLinks: stating('open'), bundledNeedsYou: { ...registry, types: [...registry.types, BLOCKED] }, needsYouSeen: {} });
  await expect.poll(async () => (await app.calls('setNeedsYouSeen')).length).toBeGreaterThan(0);
  await app.emit('onPluginLinks', stating('blocked'));
  await expect.poll(async () => (await app.calls('markNeedsYou')).map(([ids]) => ids)).toEqual([[two.id]]);
  await expect(row(page, two.title).locator('.nudge')).toHaveAttribute('data-tooltip', /Needs you — todo item Review the plugin contract — blocked/);
  await expect(row(page, none.title).locator('.nudge')).not.toHaveAttribute('data-tooltip', /Needs you/);
});

test("a plugin's links of a kind another plugin declares show under that kind's mark, with what it knows of them", async ({ app, page }) => {
  const tracker = pluginReport('acme/tracker', [], { [two.id]: [item('remote', 'From the tracker')] }, { known: { [TODO]: {remote: { label: 'From the tracker, known' } } } });
  await app.boot({ ...fixture, pluginLinks: [...plugins(), tracker] });
  const mark = row(page, two.title).locator('.acme--todo--todo-badge');
  await expect(mark).toHaveText('3');
  await mark.click();
  await expect(page.locator(menuLabels)).toHaveText(['Review the plugin contract', 'Ship phase 1', 'From the tracker, known']);
});

test('what a plugin knows of a link names it in its list, over what the session’s link says', async ({ app, page }) => {
  await app.boot({ ...fixture, pluginLinks: knowing('open') });
  await row(page, two.title).locator('.acme--todo--todo-badge').click();
  await expect(page.locator(menuLabels)).toHaveText(['Review the contract, again', 'Ship phase 1']);
});

test("a plugin's kind going takes its mark, its pill and its has: value with it, and coming back brings them again", async ({ app, page }) => {
  await app.boot(fixture);
  await page.locator('#filter-toggle').click();
  await page.locator('#search').fill(`has:${TODO}`);
  await expect(row(page, none.title)).toHaveCount(0);

  await app.emit('onPluginLinks', [ticketsReport({})]);
  await expect(page.locator('#link-pills button')).toHaveText(['Ticket', 'Page']);
  await expect(page.locator('#query-problems li')).toHaveText([`${TODO} is not a value of has:.`]);
  await page.locator('#search').fill('');
  await expect(row(page, two.title).locator('.acme--todo--todo-badge')).toHaveCount(0);

  await app.emit('onPluginLinks', plugins());
  await expect(page.locator('#link-pills button')).toHaveText(['Ticket', 'Page', 'Todo']);
  await expect(row(page, two.title).locator('.acme--todo--todo-badge')).toHaveText('2');
});

test("a change to a plugin's links shows on the row of the session it names", async ({ app, page }) => {
  await app.boot(fixture);
  const mark = row(page, two.title).locator('.acme--todo--todo-badge');
  await expect(mark).toHaveText('2');
  await app.emit('onPluginLinks', plugins([...items, item('third', 'A third item')]));
  await expect(mark).toHaveText('3');
});

test("a change to one session's plugin links draws only that session's row again", async ({ app, page }) => {
  await app.boot(fixture);
  await expect(row(page, two.title).locator('.acme--todo--todo-badge')).toHaveText('2');
  // A title written over in the page stays until its row is drawn again.
  await row(page, none.title).locator('.card-title').evaluate((title) => (title.textContent = 'Not drawn again'));
  await app.emit('onPluginLinks', plugins([...items, item('third', 'A third item')]));
  await expect(row(page, two.title).locator('.acme--todo--todo-badge')).toHaveText('3');
  await expect(row(page, 'Not drawn again')).toHaveCount(1);
});
