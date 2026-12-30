import type { PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';
import { expect, group, groupHeading, menuItem, PROJECT, row, session, test, titlesIn, type TerminalLaunch } from '@ortho-code/claude-ui-plugin-kit/window/experimental';
import { filedIn, grouped, groupKeeps, readGroups } from './groups';

// A session started in a group, and one that goes on from a session in one, is filed there by the plugin (docs/architecture/sessions.md § App-side metadata and session groups).
const filed = session({ id: '00000000-0000-4000-8000-0000000000a1', title: 'Filed already' });
const fixture = {
  sessions: [filed],
  ...grouped(
    [
      { id: 'g-empty', name: 'Empty one', project: PROJECT },
      { id: 'g-work', name: 'Work', project: PROJECT },
    ],
    { [filed.id]: 'g-work' },
  ),
};
let plugins: PluginRead[];
test.beforeAll(async () => {
  plugins = [await readGroups()];
});

test("a session started from a group's + is filed in that group", async ({ app, page }) => {
  await app.boot({ plugins, ...fixture });
  await groupHeading(page, 'Empty one').locator('.group-add').click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  const [[, launch]] = (await app.calls('startTerminal')) as [string, TerminalLaunch][];
  expect(await groupKeeps(app)).toEqual([filedIn(launch.sessionId, 'g-empty')]);
  await expect(titlesIn(group(page, 'Empty one'))).toHaveCount(1);
});

test('a fork is filed in the group of the session it goes on from', async ({ app, page }) => {
  await app.boot({ plugins, ...fixture });
  await row(page, filed.title).locator('.session-kebab').click();
  await menuItem(page, 'Fork this session').click();
  await page.locator('#rename-ok').click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  const [[, launch]] = (await app.calls('startTerminal')) as [string, TerminalLaunch][];
  await expect.poll(() => groupKeeps(app)).toEqual([filedIn(launch.sessionId, 'g-work')]);
  await expect(titlesIn(group(page, 'Work'))).toHaveCount(2);
});
