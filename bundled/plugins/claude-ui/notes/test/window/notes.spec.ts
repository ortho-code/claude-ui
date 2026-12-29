import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { readPlugin, type PluginRead } from '@claude-ui/plugin-kit/testing';
import { expect, listPlugin, panelRow, row, session, tab, test, withList, type ExperimentalBoot } from '@claude-ui/plugin-kit/window/experimental';

// A note on a session: Add note… and Edit note… in its menu, its mark on the row with the note on hover and a press to edit it, the note in the row's tooltip and the menu's header, and has:claude-ui/notes/note with its pill.
const DIR = path.resolve(__dirname, '../..');
let notes: PluginRead;
test.beforeAll(async () => {
  notes = await readPlugin(DIR);
});

const noted = session({ id: '00000000-0000-4000-8000-0000000000b1', title: 'Fix the login redirect' });
const bare = session({ id: '00000000-0000-4000-8000-0000000000b2', title: 'Tidy the docs' });
const NOTE = 'claude-ui/notes';
const setup = (kept: Record<string, string> = {}): ExperimentalBoot => ({
  plugins: [notes],
  sessions: [noted, bare],
  openSessions: [noted.id],
  history: { [noted.id]: [], [bare.id]: [] },
  sessionData: { [NOTE]: Object.fromEntries(Object.entries(kept).map(([id, text]) => [id, { text }])) },
});

const MARK = '.claude-ui--notes--note-badge';
const mark = (page: Page, title: string): Locator => row(page, title).locator(MARK);
// Visible ones: a closed menu keeps its rows in the page, hidden.
const menuItems = (page: Page): Locator => page.locator('.kebab-menu:not(.submenu) button.menu-row:visible');
const menuHeader = (page: Page): Locator => page.locator('.kebab-menu:not(.submenu) .menu-header').first();
const openMenu = async (page: Page, title: string): Promise<void> => {
  if (await menuItems(page).count()) await page.locator('#search').click();
  await expect(menuItems(page)).toHaveCount(0);
  await row(page, title).locator('.session-kebab').click();
};
const save = async (page: Page, text: string): Promise<void> => {
  await page.locator('#rename-textarea').fill(text);
  await page.locator('#rename-ok').click();
  await expect(page.locator('#rename-overlay')).toBeHidden();
};

test('Add note… asks for the note in the prompt titled by the session, and the mark shows it, trimmed, on that row alone', async ({ app, page }) => {
  await app.boot(setup());
  await expect(mark(page, noted.title)).toHaveCount(0);
  await openMenu(page, noted.title);
  await menuItems(page).filter({ hasText: 'Add note…' }).click();
  await expect(page.locator('#rename-title')).toHaveText(`Note: ${noted.title}`);
  await expect(page.locator('#rename-path')).toHaveText('Shown when you hover the note mark on its row; save it empty to remove it.');
  await save(page, '  waiting on review  ');
  await expect(mark(page, noted.title)).toHaveAttribute('data-tooltip', 'waiting on review');
  await expect(mark(page, bare.title)).toHaveCount(0);
  expect((await app.calls('keepPluginSession')).filter(([plugin]) => plugin === NOTE)).toEqual([[NOTE, noted.id, { text: 'waiting on review' }]]);
});

test("the prompt's title, naming the session, breaks a long word to fit", async ({ app, page }) => {
  const long = session({ id: '00000000-0000-4000-8000-0000000000b3', title: 'x'.repeat(200) });
  await app.boot({ ...setup(), sessions: [long], openSessions: [], history: { [long.id]: [] } });
  await openMenu(page, long.title);
  await menuItems(page).filter({ hasText: 'Add note…' }).click();
  const title = page.locator('#rename-title');
  await expect(title).toHaveText(`Note: ${long.title}`);
  expect(await title.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('a press on the mark opens the note to edit, Edit note… in the menu too, and saving it empty removes it and its mark', async ({ app, page }) => {
  await app.boot(setup({ [noted.id]: 'waiting on review' }));
  await mark(page, noted.title).click();
  await expect(page.locator('#rename-textarea')).toHaveValue('waiting on review');
  await save(page, 'merged, check the deploy');
  await expect(mark(page, noted.title)).toHaveAttribute('data-tooltip', 'merged, check the deploy');
  await openMenu(page, noted.title);
  await menuItems(page).filter({ hasText: 'Edit note…' }).click();
  await expect(page.locator('#rename-textarea')).toHaveValue('merged, check the deploy');
  await save(page, '   ');
  await expect(mark(page, noted.title)).toHaveCount(0);
  expect((await app.calls('keepPluginSession')).at(-1)).toEqual([NOTE, noted.id, null]);
  await openMenu(page, noted.title);
  await expect(menuItems(page).filter({ hasText: 'Add note…' })).toHaveCount(1);
});

test("the note is the row's tooltip's last line, in full, and its first line is in the menu's header; the tab shows no mark", async ({ app, page }) => {
  await app.boot(setup({ [noted.id]: 'waiting on review\nthen merge' }));
  await expect(row(page, noted.title)).toHaveAttribute('data-tooltip', /\nNote: waiting on review\nthen merge$/);
  await openMenu(page, noted.title);
  await expect(menuHeader(page)).toContainText('waiting on review');
  await expect(menuHeader(page)).not.toContainText('then merge');
  await expect(tab(page, noted.title)).toBeVisible();
  await expect(tab(page, noted.title).locator(MARK)).toHaveCount(0);
});

test("the mark shows on a panel's row naming the session, with the note on hover, and on no row naming another or none", async ({ app, page }) => {
  await app.boot({ ...setup({ [noted.id]: 'waiting on review' }), plugins: [notes, await listPlugin()], ...withList([{ text: 'The login', session: noted.id }, { text: 'The docs', session: bare.id }, { text: 'Nobody' }]) });
  await expect(panelRow(page, 'The login').locator(MARK)).toHaveAttribute('data-tooltip', 'waiting on review');
  await expect(panelRow(page, 'The docs')).toBeVisible();
  await expect(panelRow(page, 'Nobody')).toBeVisible();
  await expect(page.locator('.list-row').locator(MARK)).toHaveCount(1);
});

test('a finished session\'s menu has Add note… too', async ({ app, page }) => {
  await app.boot({ ...setup(), openSessions: [], finished: { [noted.id]: Date.parse('2026-10-01T08:00:00.000Z') } });
  await openMenu(page, noted.title);
  await expect(menuItems(page).filter({ hasText: 'Add note…' })).toHaveCount(1);
});

test('the Noted pill writes has:claude-ui/notes/note and leaves the sessions with a note, and a free word finds a note\'s words', async ({ app, page }) => {
  await app.boot(setup({ [noted.id]: 'waiting on the design review' }));
  await page.locator('#filter-toggle').click();
  const pill = page.locator('#claude-ui--notes--note-filter');
  await expect(pill).toHaveText('Noted');
  await pill.click();
  await expect(page.locator('#search')).toHaveValue(`has:${NOTE}/note`);
  await expect(row(page, noted.title)).toBeVisible();
  await expect(row(page, bare.title)).toHaveCount(0);
  await page.locator('#search').fill('design');
  await expect(row(page, noted.title)).toBeVisible();
  await expect(row(page, bare.title)).toHaveCount(0);
});

test('switched off, it adds nothing: no item, no mark, no pill, and its has: value holds of no session, with a line saying why', async ({ app, page }) => {
  await app.boot({ ...setup({ [noted.id]: 'waiting on review' }), plugins: [], pluginsOff: [NOTE] });
  await expect(row(page, noted.title)).toBeVisible();
  await expect(mark(page, noted.title)).toHaveCount(0);
  await openMenu(page, noted.title);
  await expect(menuItems(page).filter({ hasText: /note…$/ })).toHaveCount(0);
  await page.locator('#search').click();
  await page.locator('#filter-toggle').click();
  await expect(page.locator('#claude-ui--notes--note-filter')).toHaveCount(0);
  await page.locator('#search').fill(`has:${NOTE}/note`);
  await expect(row(page, noted.title)).toHaveCount(0);
  await expect(page.locator('.query-idle')).toContainText(NOTE);
});
