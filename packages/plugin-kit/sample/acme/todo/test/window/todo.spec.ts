import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { readPlugin, runPlugin, type PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';
import { allowClipboard, clipboardText, expect, listPlugin, lookOf, token, menuItem, panelRow, row, rowMark, session, test, withList } from '@ortho-code/claude-ui-plugin-kit/window';
import { LIST_FILE, pageOf } from '../../todo.js';

const NAME = 'acme/todo';
const login = session({ id: '00000000-0000-4000-8000-0000000000c1', title: 'Fix the login' });
const docs = session({ id: '00000000-0000-4000-8000-0000000000c2', title: 'Tidy the docs' });

let todo: PluginRead;
test.beforeAll(async () => {
  todo = await readPlugin(path.resolve(import.meta.dirname, '../..'));
});

const mark = (at: Locator): Locator => at.locator('.acme--todo--item-badge');
const pick = async (page: Page, title: string, item: string): Promise<void> => {
  await row(page, title).getByLabel('Session options').click();
  await menuItem(page, item).click();
};

test('an item added from a session’s menu is kept by the main code, marks its session, and becomes its link', async ({ app, page }) => {
  const data = mkdtempSync(path.join(tmpdir(), 'acme-todo-'));
  await app.boot({ plugins: [todo], sessions: [login, docs], mains: { [NAME]: { data } } });
  await expect(mark(row(page, login.title))).toHaveCount(0);

  await pick(page, login.title, 'Add to your todo list…');
  await page.keyboard.type('Ask for the logs');
  await page.keyboard.press('Enter');

  await expect(mark(row(page, login.title))).toHaveAttribute('data-tooltip', 'Ask for the logs');
  await expect(mark(row(page, docs.title))).toHaveCount(0);
  expect(await app.keptSessionData(NAME)).toEqual({ [login.id]: 'Ask for the logs' });
  expect(JSON.parse(readFileSync(path.join(data, LIST_FILE), 'utf8'))).toEqual([{ title: 'Ask for the logs', session: login.id }]);

  await app.run(todo, runPlugin(todo, { sessions: { [login.id]: [], [docs.id]: [] }, data }));
  await expect(rowMark(page, login.title, 'acme/todo/todo')).toBeVisible();
});

test('a press on the mark opens the item’s page, on a panel’s row too', async ({ app, page }) => {
  await app.boot({ plugins: [todo, await listPlugin()], sessions: [login], sessionData: { [NAME]: { [login.id]: 'Ask for the logs' } }, ...withList([{ text: 'The login', session: login.id }]) });
  expect((await lookOf(mark(row(page, login.title)))).color).toBe(await token(page, '--ready'));
  await mark(row(page, login.title)).click();
  await expect.poll(() => app.openedLinks()).toEqual([pageOf('Ask for the logs')]);
  await mark(panelRow(page, 'The login')).click();
  await expect.poll(() => app.openedLinks()).toHaveLength(2);
});

test('Copy todo item copies the item’s title', async ({ app, page }) => {
  await allowClipboard(page);
  await app.boot({ plugins: [todo], sessions: [login], sessionData: { [NAME]: { [login.id]: 'Ask for the logs' } } });
  await pick(page, login.title, 'Copy todo item');
  await expect.poll(() => clipboardText(page)).toBe('Ask for the logs');
});

test('Hide todo marks hides them, and is kept', async ({ app, page }) => {
  await app.boot({ plugins: [todo], sessions: [login], sessionData: { [NAME]: { [login.id]: 'Ask for the logs' } } });
  await expect(mark(row(page, login.title))).toBeVisible();
  expect(await app.keptData(NAME)).toBeUndefined();
  await pick(page, login.title, 'Hide todo marks');
  await expect(mark(row(page, login.title))).toHaveCount(0);
  expect(await app.keptData(NAME)).toEqual({ marks: 'hidden' });
});
