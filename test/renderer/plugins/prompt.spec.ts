import type { Locator, Page } from '@playwright/test';
import { session } from '../support/fixture';
import { expect, test } from '../support/harness';
import { row } from '../support/window';
import { JOTTER, JOTTER_FIELDS } from './jotter';

// A plugin asks for a text in the app's own prompt (docs/plugins.md § Window code, `look.promptText`).

const fixing = session({ title: 'Fix the importer' });
const setup = { sessions: [fixing], pluginWindows: [JOTTER], sessionFields: JOTTER_FIELDS, sessionData: { 'acme/jotter': { [fixing.id]: { text: 'first thought' } } } };

const dialog = (page: Page): Locator => page.locator('#rename-dialog');
const ask = async (page: Page): Promise<void> => {
  await row(page, fixing.title).locator('.session-kebab').click();
  await page.locator('.kebab-menu:not(.submenu) button.menu-row:visible', { hasText: 'Write a jot…' }).click();
};

test('the prompt says its title and line, holds the text it starts with, names its button, and is a field of several lines named by its title', async ({ app, page }) => {
  await app.boot(setup);
  await ask(page);
  await expect(dialog(page).locator('#rename-title')).toHaveText(`Jot: ${fixing.title}`);
  await expect(dialog(page).locator('#rename-path')).toHaveText('What to remember');
  await expect(dialog(page).locator('#rename-ok')).toHaveText('Keep');
  await expect(dialog(page).getByLabel(`Jot: ${fixing.title}`)).toHaveValue('first thought');
  await expect(dialog(page).locator('#rename-input')).toBeHidden();
});

test('Ctrl+Enter answers the text, Enter only breaks the line', async ({ app, page }) => {
  await app.boot(setup);
  await ask(page);
  const field = dialog(page).locator('#rename-textarea');
  await field.press('End');
  await field.press('Enter');
  await field.pressSequentially('second');
  await field.press('Control+Enter');
  await expect(page.locator('#rename-overlay')).toBeHidden();
  await expect.poll(async () => (await app.calls('keepPluginSession')).at(-1)).toEqual(['acme/jotter', fixing.id, { text: 'first thought\nsecond' }]);
});

test('Cancel answers nothing, and nothing is kept', async ({ app, page }) => {
  await app.boot(setup);
  await ask(page);
  await dialog(page).locator('#rename-cancel').click();
  await expect(page.locator('#rename-overlay')).toBeHidden();
  expect(await app.calls('keepPluginSession')).toEqual([]);
});
