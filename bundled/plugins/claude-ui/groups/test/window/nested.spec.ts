import type { Page } from '@playwright/test';
import type { PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';
import { arranged, expect, group, menuItem, PROJECT, row, session, test, threadsPlugin, titlesIn, type TerminalLaunch } from '@ortho-code/claude-ui-plugin-kit/window/experimental';
import { filedIn, grouped, GROUP_MOVE, groupKeeps, readGroups } from './groups';

// A session nested under another, by the nesting another plugin declares, here the kit's stand-in, is drawn in its head's group, so the groups move and file it with its head (docs/architecture/session-list.md § Parents).
const research = session({ id: '00000000-0000-4000-8000-0000000000f1', title: 'Research' });
const plan = session({ id: '00000000-0000-4000-8000-0000000000f2', title: 'Plan' });
const groups = [
  { id: 'g-work', name: 'Work', project: PROJECT },
  { id: 'g-other', name: 'Other', project: PROJECT },
];
const threads = (settings: Record<string, unknown> = {}): ReturnType<typeof arranged> => arranged({ heads: [research.id], under: { [plan.id]: research.id }, settings });
/** Research at the head of a thread with Plan in it, each filed in the group `groupOf` names. */
const nested = (groupOf: Record<string, string>, settings?: Record<string, unknown>): ReturnType<typeof arranged> => {
  const [own, thread] = [grouped(groups, groupOf), threads(settings)];
  return { pluginData: own.pluginData, sessionData: { ...own.sessionData, ...thread.sessionData }, settings: thread.settings };
};
const fixture = {
  sessions: [research, plan],
  history: { [research.id]: [], [plan.id]: [] },
  openSessions: [research.id],
  ...nested({ [research.id]: 'g-work', [plan.id]: 'g-work' }),
};
let plugins: PluginRead[];
test.beforeAll(async () => {
  plugins = [await readGroups(), await threadsPlugin()];
});

const openMenu = (page: Page, title: string): Promise<void> => row(page, title).locator('.session-kebab').click();

test("the bar's New group… moves a head and the session under it ticked together, still nested", async ({ app, page }) => {
  await app.boot({ plugins, ...fixture });
  await group(page, 'Work').locator('> .section-heading .group-kebab').click();
  await page.locator('.kebab-menu:not(.submenu) button.menu-row', { hasText: /^Select sessions…$/ }).click();
  await page.locator(`#bulk-bar [data-act="${GROUP_MOVE}"]`).click();
  await page.locator('.kebab-menu button.menu-row', { hasText: /^New group…$/ }).click();
  await page.locator('#rename-input').fill('Next');
  await page.locator('#rename-ok').click();

  await expect(titlesIn(group(page, 'Next'))).toHaveCount(2);
  await expect(row(page, plan.title)).toHaveClass(/\bchild\b/);
  // Filed by its head alone, so the session under it is not taken out of its thread.
  expect(((await groupKeeps(app)) as [string, string][]).map(([, id]) => id)).toEqual([research.id]);
});

test("a fork of a nested session is filed in the group it is drawn in, its head's, whatever its own group says", async ({ app, page }) => {
  await app.boot({ plugins, ...fixture, ...nested({ [research.id]: 'g-work', [plan.id]: 'g-other' }) });
  await openMenu(page, plan.title);
  await menuItem(page, 'Fork this session').click();
  await page.locator('#rename-ok').click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  const forked = ((await app.calls('startTerminal')) as [string, TerminalLaunch][])[0][1].sessionId;
  await expect.poll(() => groupKeeps(app)).toEqual([filedIn(forked, 'g-work')]);
});

test("a nested session's Move to group is unavailable, since it moves with its head", async ({ app, page }) => {
  await app.boot({ plugins, ...fixture, ...nested({ [research.id]: 'g-work', [plan.id]: 'g-work' }, { unavailableItems: 'dim' }) });
  await openMenu(page, plan.title);
  await expect(menuItem(page, 'Move to group')).toHaveAttribute('data-tooltip', 'It moves with its parent');
});
