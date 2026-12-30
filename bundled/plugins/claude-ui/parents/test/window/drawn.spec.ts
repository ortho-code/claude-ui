import type { PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';
import { arranged, expect, menuItem, row, session, settingsFileWith, test, threadsPlugin } from '@ortho-code/claude-ui-plugin-kit/window/experimental';
import { readParents, work } from './parents';

// Your pieces of work are the nesting the list draws unless the setting `nesting` names another, here the kit's stand-in's threads, and the plugin's items and its finish stand for them only while they are the ones drawn.
const head = session({ id: '00000000-0000-4000-8000-0000000000b1', title: 'Thread head' });
const reply = session({ id: '00000000-0000-4000-8000-0000000000b2', title: 'Thread reply' });
const loose = session({ id: '00000000-0000-4000-8000-0000000000b3', title: 'Loose work' });
const threads = arranged({ heads: [head.id], under: { [reply.id]: head.id } });
/** The threads, and pieces of work that say otherwise, so a check sees which the list nests by. */
const fixture = { sessions: [head, reply, loose], settings: threads.settings };
let plugins: PluginRead[];
test.beforeAll(async () => {
  plugins = [await readParents(), await threadsPlugin()];
});

test("without the setting the list nests by your pieces of work, and the plugin's items are offered", async ({ app, page }) => {
  await app.boot({ plugins, ...fixture, sessionData: { ...threads.sessionData, ...work([head.id], { [loose.id]: head.id }) }, settings: settingsFileWith('settings.json', {}) });
  await expect(row(page, loose.title)).toHaveClass(/\bchild\b/);
  await expect(row(page, reply.title)).not.toHaveClass(/\bchild\b/);
  await expect(row(page, head.title).locator('.parent-mark')).toHaveAttribute('aria-label', 'Parent of 1 session');
  await row(page, head.title).locator('.session-kebab').click();
  await expect(menuItem(page, 'Remove as parent')).toBeVisible();
});

test("while another plugin's nesting is drawn, the plugin's items are not offered", async ({ app, page }) => {
  await app.boot({ plugins, ...fixture, sessionData: { ...threads.sessionData, ...work([head.id]) } });
  await expect(row(page, reply.title)).toHaveClass(/\bchild\b/);
  await row(page, head.title).locator('.session-kebab').click();
  await expect(menuItem(page, 'Finished')).toBeVisible();
  await expect(menuItem(page, 'Remove as parent')).toHaveCount(0);
});

test("while another plugin's nesting is drawn, the plugin widens no finish", async ({ app, page }) => {
  await app.boot({ plugins, ...fixture, sessionData: { ...threads.sessionData, ...work([loose.id], { [head.id]: loose.id }) } });
  await row(page, loose.title).locator('.session-kebab').click();
  await menuItem(page, 'Finished').click();
  await expect.poll(() => app.calls('finish')).toEqual([[[loose.id]]]);
});
