import type { Locator, Page } from '@playwright/test';
import type { PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';
import { arranged, expect, group, groupHeading, groupHeadings, menuItem, PROJECT, projectHeading, row, session, settingsFileWith, shelvesPlugin, test, titlesIn } from '@ortho-code/claude-ui-plugin-kit/window/experimental';
import { grouped, readGroups } from './groups';

// Your own groups are the grouping the list draws unless the setting `grouping` names another, here the kit's stand-in's shelves, and the plugin's items stand for them only while they are the ones drawn.
const one = session({ id: '00000000-0000-4000-8000-0000000000a1', title: 'First work' });
const two = session({ id: '00000000-0000-4000-8000-0000000000a2', title: 'Second work' });
const own = grouped([{ id: 'g-own', name: 'Own group', project: PROJECT }], { [one.id]: 'g-own', [two.id]: 'g-own' });
const shelves = arranged({ shelves: [{ id: 'reviews', name: 'Reviews', project: PROJECT }], on: { [one.id]: 'reviews' }, settings: { unavailableItems: 'dim' } });
const fixture = {
  sessions: [one, two],
  pluginData: { ...own.pluginData, ...shelves.pluginData },
  sessionData: { ...own.sessionData, ...shelves.sessionData },
  settings: shelves.settings,
};
let plugins: PluginRead[];
test.beforeAll(async () => {
  plugins = [await readGroups(), await shelvesPlugin()];
});

const menuItems = (page: Page): Locator => page.locator('.kebab-menu:not(.submenu) button.menu-row');

test('without the setting the list draws your own groups', async ({ app, page }) => {
  await app.boot({ plugins, ...fixture, settings: settingsFileWith('settings.json', {}) });
  await expect(groupHeadings(page)).toHaveText(['Own group']);
  await expect(titlesIn(group(page, 'Own group'))).toHaveText([one.title, two.title]);
  // Among the plugins' creating items by the plugins' names, so after the stand-in's.
  await projectHeading(page, 'demo').locator('.project-kebab').click();
  const labels = await menuItems(page).allTextContents();
  expect(labels).toContain('New shelf…');
  expect(labels.indexOf('New group…')).toBe(labels.indexOf('New shelf…') + 1);
});

test("while another plugin's grouping is drawn, the plugin's items are gone: Move to group from a session's menu, New group… from a project's, Rename… and Delete group from a shelf's", async ({ app, page }) => {
  await app.boot({ plugins, ...fixture });
  await expect(groupHeadings(page)).toHaveText(['Reviews']);
  await projectHeading(page, 'demo').locator('.project-kebab').click();
  await expect(menuItem(page, 'New shelf…')).toBeVisible();
  await expect(menuItem(page, 'New group…')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await row(page, two.title).locator('.session-kebab').click();
  await expect(menuItem(page, 'Put on shelf')).toBeVisible();
  await expect(menuItem(page, 'Move to group')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await groupHeading(page, 'Reviews').locator('.group-kebab').click();
  await expect(menuItem(page, 'Which shelf')).toBeVisible();
  await expect(menuItems(page).filter({ hasText: /^(Rename…|Delete group)$/ })).toHaveCount(0);
});
