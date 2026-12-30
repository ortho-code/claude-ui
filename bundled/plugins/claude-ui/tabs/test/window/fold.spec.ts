import type { PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';
import { tabsKept, tabsKeeping, type TabsKept } from './tabs';
import { HOME, PROJECT, arranged, expect, row, session, shelvesPlugin, tab, tabBarFold, tabBarGroup, tabBarGroupRow, tabBarProject, tabBarRows, tabLabels, tabLabelsIn, test, type ExperimentalApp as App } from '@ortho-code/claude-ui-plugin-kit/window/experimental';

// The tab bar folds to the row of the tab on show, from the fold chevron on the line under it, to give the terminal the room; the fold is kept, and the chevron turns into the dot of a tab it hides that asks for you.
const OTHER = `${HOME}/projects/other`;
const looseOne = session({ id: '00000000-0000-4000-8000-0000000000f1', title: 'Loose one' });
const looseTwo = session({ id: '00000000-0000-4000-8000-0000000000f2', title: 'Loose two' });
const reviewOne = session({ id: '00000000-0000-4000-8000-0000000000f3', title: 'Review one' });
const reviewTwo = session({ id: '00000000-0000-4000-8000-0000000000f4', title: 'Review two' });
const elsewhere = session({ id: '00000000-0000-4000-8000-0000000000f5', title: 'Elsewhere', cwd: OTHER, repoRoot: OTHER });
const all = [looseOne, looseTwo, reviewOne, reviewTwo, elsewhere];
const shelves = arranged({ shelves: [{ id: 'review', name: 'Review', project: PROJECT }], on: { [reviewOne.id]: 'review', [reviewTwo.id]: 'review' } });
/** The shelves, and `kept` as the tabs' own data beside the open tabs. */
const tabs = (kept: Partial<Omit<TabsKept, 'open'>>): { pluginData: Record<string, unknown> } => ({ pluginData: { ...shelves.pluginData, ...tabsKeeping(kept).pluginData } });
const fixture = {
  sessions: all,
  projectOrder: [PROJECT, OTHER],
  activeProject: PROJECT,
  openSessions: all.map((s) => s.id),
  activeSession: reviewOne.id,
  ...shelves,
  ...tabs({ returnTo: { [PROJECT]: reviewOne.id } }),
  history: Object.fromEntries(all.map((s) => [s.id, []])),
};
/** The kit's stand-in with a grouping, whose shelves are the bar's groups. */
let plugins: PluginRead[];
test.beforeAll(async () => {
  plugins = [await shelvesPlugin()];
});
const folded = tabs({ returnTo: { [PROJECT]: reviewOne.id }, expanded: false });

/** The fold as the tabs last kept it in their own data. */
const keptFold = async (app: App): Promise<boolean | undefined> => (await tabsKept(app))?.expanded;

test("the chevron folds the bar to the row of the tab on show and opens it again, and the fold is kept", async ({ app, page }) => {
  await app.boot({ plugins, ...fixture });
  const fold = tabBarFold(page);
  await expect(tabBarRows(page)).toHaveCount(2);
  await expect(fold).toHaveAttribute('aria-expanded', 'true');

  await fold.click();
  await expect(tabBarRows(page)).toHaveCount(1);
  await expect(tabLabelsIn(tabBarGroupRow(page, 'Review'))).toHaveText([reviewOne.title, reviewTwo.title]);
  await expect(fold).toHaveAttribute('aria-expanded', 'false');
  await expect.poll(() => keptFold(app)).toBe(false);

  await fold.click();
  await expect(tabBarRows(page)).toHaveCount(2);
  await expect(tabLabels(page)).toHaveText([looseOne.title, looseTwo.title, reviewOne.title, reviewTwo.title]);
  await expect(fold).toHaveAttribute('aria-expanded', 'true');
  await expect.poll(() => keptFold(app)).toBe(true);
});

// The fold chevron a panel group folds from, on the line the tabs sit on: centred along it and across it, folded or not, faint until the line is pointed at.
test('the chevron lies centred on the line under the tabs, folded or not, and brightens when the line is pointed at', async ({ app, page }) => {
  await app.boot({ plugins, ...fixture });
  const fold = tabBarFold(page);
  const edge = page.locator('#tabbar-edge');
  const centredOnTheLine = async (): Promise<void> => {
    const chevron = (await fold.boundingBox())!;
    const line = (await edge.boundingBox())!;
    const lastRow = (await tabBarRows(page).last().boundingBox())!;
    // The line is the edge's top pixel, and the tabs sit on it.
    expect(lastRow.y + lastRow.height).toBeCloseTo(line.y, 1);
    expect(chevron.x + chevron.width / 2).toBeCloseTo(line.x + line.width / 2, 1);
    expect(chevron.y + chevron.height / 2).toBeCloseTo(line.y + 0.5, 1);
  };
  await centredOnTheLine();
  await expect(fold).toHaveCSS('opacity', '0.35');
  await edge.hover({ position: { x: 10, y: 3 } });
  await expect(fold).toHaveCSS('opacity', '1');

  await fold.click();
  await expect(tabBarRows(page)).toHaveCount(1);
  await centredOnTheLine();
});

test('the bar comes back folded after a restart', async ({ app, page }) => {
  await app.boot({ plugins, ...fixture, ...folded });
  await expect(tabBarRows(page)).toHaveCount(1);
  await expect(tabLabels(page)).toHaveText([reviewOne.title, reviewTwo.title]);
  await expect(tabBarFold(page)).toHaveAttribute('aria-expanded', 'false');
});

test('folded, the bar follows the tab on show to its row, wherever it was chosen', async ({ app, page }) => {
  await app.boot({ plugins, ...fixture, ...folded });
  await expect(tabLabels(page)).toHaveText([reviewOne.title, reviewTwo.title]);

  await row(page, looseTwo.title).click();
  await expect(tab(page, looseTwo.title)).toHaveClass(/\bactive\b/);
  await expect(tabBarRows(page)).toHaveCount(1);
  await expect(tabLabels(page)).toHaveText([looseOne.title, looseTwo.title]);
});

// A group's row says nothing of its project, and in All nothing else on a folded bar would; unfolded, the project's own row carries the name.
test("folded in All, a group's row carries its project's name in front of the group's", async ({ app, page }) => {
  await app.boot({ plugins, ...fixture, activeProject: null, ...tabs({}) });
  await expect(tabBarProject(page, 'demo')).toHaveCount(1);
  await expect(tabBarRows(page)).toHaveCount(3);

  await tabBarFold(page).click();
  await expect(tabBarRows(page)).toHaveCount(1);
  const kept = tabBarGroupRow(page, 'Review');
  await expect(tabLabelsIn(kept)).toHaveText([reviewOne.title, reviewTwo.title]);
  await expect(kept.locator('.tab-project-label')).toHaveText('demo');
  await expect(tabBarGroup(page, 'Review')).toBeVisible();
});

// So the pane's "Pick a tab above" always has a tab above it: the first row that holds one, which in All need not be the bar's first row.
test('folded with no tab on show, the bar keeps the first row that holds a tab', async ({ app, page }) => {
  const grouped = [reviewOne, reviewTwo, elsewhere];
  await app.boot({ plugins, ...fixture, openSessions: grouped.map((s) => s.id), activeProject: null, activeSession: null, ...tabs({ expanded: false }) });
  await expect(page.locator('#term-placeholder')).toContainText('Pick a tab above');
  await expect(tabBarRows(page)).toHaveCount(1);
  await expect(tabLabels(page)).toHaveText([reviewOne.title, reviewTwo.title]);
  await expect(tabBarRows(page).locator('.tab-project-label')).toHaveText('demo');
});

// A tab out of sight that asks something of you — waiting, or finished and not read — turns the chevron into its dot, at full strength; work in progress asks nothing and leaves the chevron be, and a tab in sight speaks for itself.
// Pointing at the line brings the chevron back, so the control says what it does before it is pressed.
test('folded, the chevron turns into the dot of a tab out of sight that asks for you, and back when its line is pointed at', async ({ app, page }) => {
  await app.boot({ plugins, ...fixture, ...folded });
  const fold = tabBarFold(page);
  const dot = fold.locator('.nudge');
  const arrow = fold.locator('svg');
  const asChevron = async (): Promise<void> => {
    await expect(arrow).toBeVisible();
    await expect(dot).toBeHidden();
    await expect(fold).toHaveCSS('opacity', '0.35');
    await expect(fold).toHaveAttribute('aria-label', 'Unfold the tab bar');
  };
  const asDot = async (status: 'waiting' | 'ready', said: string): Promise<void> => {
    await expect(dot).toBeVisible();
    await expect(dot).toHaveClass(new RegExp(`\\b${status}\\b`));
    await expect(arrow).toBeHidden();
    await expect(fold).toHaveCSS('opacity', '1');
    await expect(fold).toHaveAttribute('aria-label', `Unfold the tab bar: a tab out of sight is ${said}`);
  };
  await expect(tabLabels(page)).toHaveText([reviewOne.title, reviewTwo.title]);
  await asChevron();

  expect(await app.emit('onSessionStatus', reviewTwo.id, 'waiting', '', 'Notification')).toBe(1);
  await expect(tab(page, reviewTwo.title).locator('.nudge')).toHaveClass(/\bwaiting\b/);
  await asChevron();

  expect(await app.emit('onSessionStatus', looseOne.id, 'busy', '', 'PreToolUse')).toBe(1);
  await expect(row(page, looseOne.title).locator('.nudge')).toHaveClass(/\bbusy\b/);
  await asChevron();

  expect(await app.emit('onSessionStatus', looseOne.id, 'ready', '', 'Stop')).toBe(1);
  await asDot('ready', 'at its prompt');
  expect(await app.emit('onSessionStatus', looseTwo.id, 'waiting', '', 'Notification')).toBe(1);
  await asDot('waiting', 'waiting for you');

  await page.locator('#tabbar-edge').hover({ position: { x: 10, y: 3 } });
  await expect(arrow).toBeVisible();
  await expect(dot).toBeHidden();
  await page.mouse.move(0, 0);
  await asDot('waiting', 'waiting for you');

  // Marked read from its row in the list, the waiting one asks nothing, and the other's ready speaks; read too, nothing does.
  await row(page, looseTwo.title).locator('.nudge').click();
  await asDot('ready', 'at its prompt');
  await row(page, looseOne.title).locator('.nudge').click();
  await asChevron();

  // Unfolded, nothing is out of sight.
  await row(page, looseOne.title).locator('.nudge').click();
  await asDot('ready', 'at its prompt');
  await fold.click();
  await expect(tabBarRows(page)).toHaveCount(2);
  await page.mouse.move(0, 0);
  await expect(arrow).toBeVisible();
  await expect(dot).toBeHidden();
  await expect(fold).toHaveCSS('opacity', '0.35');
  await expect(fold).toHaveAttribute('aria-label', 'Fold the tab bar to one row');
});

// A bar of one row has nothing to fold, so the chevron is there only while the open bar has more; the line stays while there is a tab to sit on it, and goes with the bar's last tab.
test('the chevron is there only while the open bar has more than one row, and the line goes with the last tab', async ({ app, page }) => {
  const shown = { activeSession: looseOne.id, ...tabs({ returnTo: { [PROJECT]: looseOne.id } }) };
  await app.boot({ plugins, ...fixture, ...shown, openSessions: [looseOne.id, reviewOne.id] });
  await expect(tabBarRows(page)).toHaveCount(2);
  await expect(tabBarFold(page)).toBeVisible();

  // Cold, so one press of its button closes it.
  await tab(page, reviewOne.title).locator('.tab-close').click();
  await expect(tabBarRows(page)).toHaveCount(1);
  await expect(tabBarFold(page)).toBeHidden();
  await expect(page.locator('#tabbar-edge')).toBeVisible();

  await tab(page, looseOne.title).locator('.tab-close').click();
  await expect(tabBarRows(page)).toHaveCount(0);
  await expect(page.locator('#tabbar-edge')).toBeHidden();
});

// In All, a project whose tabs are all in groups draws its name in a row of its own over them: two rows, which folding makes one.
test('in All, a project name over its group is a row of its own, so the chevron is there', async ({ app, page }) => {
  await app.boot({ plugins, ...fixture, openSessions: [reviewOne.id], activeProject: null, ...tabs({}) });
  await expect(tabBarRows(page)).toHaveCount(2);
  await expect(tabBarFold(page)).toBeVisible();
});

// Folded is a stance all the same: kept unseen while there is one row, so a second row comes up folded, with the chevron to open it.
test('folded on a bar of one row, the fold is kept, and a second row comes up folded with the chevron to open it', async ({ app, page }) => {
  await app.boot({ plugins, ...fixture, openSessions: [looseOne.id], activeSession: looseOne.id, ...tabs({ returnTo: { [PROJECT]: looseOne.id }, expanded: false }) });
  await expect(tabBarRows(page)).toHaveCount(1);
  await expect(tabBarFold(page)).toBeHidden();

  await row(page, reviewOne.title).click();
  await expect(tab(page, reviewOne.title)).toHaveClass(/\bactive\b/);
  await expect(tabBarRows(page)).toHaveCount(1);
  await expect(tabLabels(page)).toHaveText([reviewOne.title]);
  await expect(tabBarFold(page)).toBeVisible();
  await expect(tabBarFold(page)).toHaveAttribute('aria-expanded', 'false');
});

// What meta.json kept for the tabs seeds their data once; from then on their own data is what comes back, not the sessions main holds.
test("the tabs come back as their own data kept them, not as main holds the sessions", async ({ app, page }) => {
  const own = { open: [reviewTwo.id, looseOne.id], returnTo: {}, expanded: false };
  await app.boot({ plugins, ...fixture, pluginData: { ...shelves.pluginData, 'claude-ui/tabs': own } });
  await expect(tabBarFold(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(tabBarRows(page)).toHaveCount(1);
  await tabBarFold(page).click();
  await expect(tabLabels(page)).toHaveText([looseOne.title, reviewTwo.title]);
});
