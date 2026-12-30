import type { PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';
import { tabsKept } from './tabs';
import { HOME, PROJECT, arranged, expect, groupHeading, session, shelvesPlugin, tab, tabBarGroupRow, tabBarGroups, tabBarProjects, tabBarRows, tabLabel, tabLabels, tabLabelsIn, test, toastButton, token, type TerminalLaunch } from '@ortho-code/claude-ui-plugin-kit/window/experimental';

const OTHER = `${HOME}/projects/other`;
const loose = session({ id: '00000000-0000-4000-8000-0000000000a1', title: 'Loose in demo' });
const inFirst = session({ id: '00000000-0000-4000-8000-0000000000a2', title: 'In First' });
const inSecond = session({ id: '00000000-0000-4000-8000-0000000000a3', title: 'In Second' });
const elsewhere = session({ id: '00000000-0000-4000-8000-0000000000b1', title: 'In other', cwd: OTHER, repoRoot: OTHER });

/** The kit's stand-in with a grouping, whose shelves are the bar's groups. */
let plugins: PluginRead[];
test.beforeAll(async () => {
  plugins = [await shelvesPlugin()];
});

// The bar used to order projects by whichever it met first; it takes the order the user set, the same one the sidebar uses (the one-behaviour rule in CLAUDE.md).
test('the tab bar sits projects in the order you set and groups in their registry order, whatever order the tabs were opened in', async ({ app, page }) => {
  await app.boot({
    sessions: [loose, inFirst, inSecond, elsewhere],
    projectOrder: [PROJECT, OTHER],
    activeProject: null,
    // Opened other-project first, and the later group before the earlier one.
    openSessions: [elsewhere.id, inFirst.id, inSecond.id, loose.id],
    plugins,
    ...arranged({
      shelves: [
        { id: 'g-second', name: 'Second', project: PROJECT },
        { id: 'g-first', name: 'First', project: PROJECT },
      ],
      on: { [inFirst.id]: 'g-first', [inSecond.id]: 'g-second' },
    }),
  });

  const rows = tabBarRows(page);
  await expect(rows).toHaveCount(4);
  const clusters = await rows.evaluateAll((all) => all.map((row) => (row as HTMLElement).dataset.cluster));
  expect(clusters).toEqual([`${PROJECT}\0`, `${PROJECT}\0g-second`, `${PROJECT}\0g-first`, `${OTHER}\0`]);
  await expect(tabLabelsIn(rows.nth(0))).toHaveText([loose.title]);
  await expect(tabLabelsIn(rows.nth(3))).toHaveText([elsewhere.title]);

  // A live project's label is in the text colour, like its heading in the sidebar; a group's icon is muted beside its name (lost once to a renamed class, 5c7afd7).
  await expect(tabBarProjects(page).first()).toHaveCSS('color', await token(page, '--text'));
  await expect(tabBarGroups(page).first().locator('.heading-icon')).toHaveCSS('color', await token(page, '--muted'));
});

// A tab's place is its run's, which claude's own `/resume` keeps while it moves the run to a session that already exists and no other tab runs.
test('a tab whose claude resumes another session keeps its place in the bar, and in what is kept', async ({ app, page }) => {
  const [first, middle, last] = [loose, inFirst, inSecond];
  const resumed = session({ id: '00000000-0000-4000-8000-0000000000c1', title: 'Resumed one' });
  await app.boot({ sessions: [first, middle, last, resumed], history: { [first.id]: [], [resumed.id]: [] }, openSessions: [first.id, middle.id, last.id] });
  // Dragged first, so the bar's order is no longer the order the sessions were taken up in.
  const from = (await tab(page, last.title).boundingBox())!;
  const to = (await tab(page, first.title).boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + 4, to.y + to.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect(tabLabels(page)).toHaveText([last.title, first.title, middle.title]);
  await tabLabel(page, first.title).click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  const [[, launch]] = (await app.calls('startTerminal')) as [string, TerminalLaunch][];
  expect(await app.emit('onTerminalData', 1, 'claude is here')).toBe(1);

  await app.emit('onSessionStatus', first.id, 'closed', launch.tabToken ?? '', 'SessionEnd');
  expect(await app.emit('onSessionStart', resumed.id, launch.tabToken ?? '', 'resume')).toBe(1);

  await expect(tabLabels(page)).toHaveText([last.title, resumed.title, middle.title]);
  await expect.poll(async () => (await tabsKept(app))?.open).toEqual([last.id, resumed.id, middle.id]);
});

// An Undo puts the tabs a finish took together back where each stood, counted in the order they went, as one taken alone is.
test('an Undo of a finish of several tabs puts each back where it stood in the bar', async ({ app, page }) => {
  const [first, second] = [inFirst, inSecond];
  await app.boot({
    sessions: [first, second, loose],
    history: { [first.id]: [], [second.id]: [], [loose.id]: [] },
    openSessions: [first.id, second.id, loose.id],
    plugins,
    ...arranged({ shelves: [{ id: 'g-work', name: 'Work', project: PROJECT }], on: { [first.id]: 'g-work', [second.id]: 'g-work' } }),
  });
  // Dragged first, so the bar's order is no longer the order the sessions were taken up in.
  const from = (await tab(page, second.title).boundingBox())!;
  const to = (await tab(page, first.title).boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + 4, to.y + to.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect(tabLabelsIn(tabBarGroupRow(page, 'Work'))).toHaveText([second.title, first.title]);

  await groupHeading(page, 'Work').locator('.group-kebab').click();
  await page.locator('.kebab-menu:not(.submenu) button.menu-row', { hasText: /^Select sessions…$/ }).click();
  await page.locator('#bulk-bar [data-act="finish"]').click();
  await expect(tabLabels(page)).toHaveText([loose.title]);
  await toastButton(page, 'Undo').click();

  await expect(tabLabelsIn(tabBarGroupRow(page, 'Work'))).toHaveText([second.title, first.title]);
});
