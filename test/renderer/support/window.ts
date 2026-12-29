import type { Locator, Page } from '@playwright/test';
import { cssName } from '../../../src/shared/plugins/full-names';

/**
 * Where the checks find things in the window, each in one place: a class the window renames is renamed here, rather than in every check that looked for it.
 * A check finds through these; what it then asks of what it found (a class, a text, a count) is the check's own.
 */

/** The request at the top of the history's view, by the rule its steps go by: the last one whose request line is at or above the top. */
export function historyAtTop(page: Page): Promise<string> {
  return page.evaluate(() => {
    const scroller = document.querySelector<HTMLElement>('.history-scroll')!;
    let found = '';
    for (const request of document.querySelectorAll<HTMLElement>('.history .exchange-request')) {
      if (request.offsetTop - 4 <= scroller.scrollTop + 8) found = request.querySelector('.exchange-request-text')!.textContent!;
    }
    return found;
  });
}

/** The button of the toast up that says `label`, such as Undo. */
export const toastButton = (page: Page, label: string): Locator => page.locator('#toast .toast-action').filter({ hasText: new RegExp(`^${label}$`) });

/** The session list's view menu, which names the view on show. */
export const viewMenu = (page: Page): Locator => page.locator('#view-menu');

/** The item of the open menu that says `label`. */
export const menuItem = (page: Page, label: string): Locator => page.locator('.kebab-menu button.menu-row', { hasText: new RegExp(`^${label}$`) });

/** Pick the view named `name` from the session list's view menu. */
export async function pickView(page: Page, name: string): Promise<void> {
  await viewMenu(page).click();
  await menuItem(page, name).click();
}

/** Every row of the session list. */
export const rows =(page: Page): Locator => page.locator('#sessions .session');

/** The session list's row whose title holds `title`: its title alone, since the row's whole text runs the title into its time, and "Beta work 1" then "50 d ago" holds "Beta work 15". */
export const row = (page: Page, title: string): Locator => rows(page).filter({ has: page.locator('.card-title', { hasText: title }) });

/** The mark of a kind of link, by its full name, on the session list's row whose title holds `title`, which counts its links and opens their list. */
export const rowMark = (page: Page, title: string, kind: string): Locator => row(page, title).locator(`.${cssName(kind)}-badge`);

/** The titles of the rows inside `scope`, such as one group, in the list's order. */
export const titlesIn = (scope: Locator): Locator => scope.locator('.session .card-title');

/** Every row's title, in the list's order. */
export const titles = (page: Page): Locator => titlesIn(page.locator('#sessions'));

/** Every row's title, sorted: what the list shows, for a check that is not about the order. */
export const sortedTitles = async (page: Page): Promise<string[]> => (await titles(page).allTextContents()).sort();

/** Every project heading's name in the session list, in its order. */
export const headings = (page: Page): Locator => page.locator('#sessions .project > .section-heading .label');

/** The session list's section for the project named exactly `name`. */
export const project = (page: Page, name: string): Locator => page.locator('#sessions .project', { has: page.locator('> .section-heading .label', { hasText: new RegExp(`^${name}$`) }) });

/** That project's heading: what folds it, and what a jump to it lands on. */
export const projectHeading = (page: Page, name: string): Locator => project(page, name).locator('> .section-heading');

/** Every group heading's name in the session list, in its order. */
export const groupHeadings = (page: Page): Locator => page.locator('#sessions .group > .section-heading .label');

/** The session list's section for the group named exactly `name`. */
export const group = (page: Page, name: string): Locator => page.locator('#sessions .group', { has: page.locator('> .section-heading .label', { hasText: new RegExp(`^${name}$`) }) });

/** That group's heading. */
export const groupHeading = (page: Page, name: string): Locator => group(page, name).locator('> .section-heading');

/** Every entry in the project switcher, All first. */
export const switcherEntries = (page: Page): Locator => page.locator('.switcher-item');

/** The switcher's entry for the project named exactly `name`, or All. */
export const switcherEntry = (page: Page, name: string): Locator => switcherEntries(page).filter({ has: page.locator('.switcher-item-name', { hasText: new RegExp(`^${name}$`) }) });

/** What a switcher entry draws of its project's sessions: their count asking for you, the busy dot, or nothing. */
export const switcherRollUp = (page: Page, name: string): Locator => switcherEntry(page, name).locator('.switcher-roll-up');

/** Every switcher entry's name, in its order. */
export const switcherNames = (page: Page): Locator => switcherEntries(page).locator('.switcher-item-name');

/** Open the switcher and choose the project named exactly `name`, or All: the one step here that does rather than finds, since four checks took it in the same two lines. */
export async function chooseProject(page: Page, name: string): Promise<void> {
  await page.locator('#switcher-current').click();
  await switcherEntry(page, name).click();
}

/** Every tab in the tab bar. */
export const tabs = (page: Page): Locator => page.locator('#tabbar .tab');

/** The tab whose label holds `title`. */
export const tab = (page: Page, title: string): Locator => tabs(page).filter({ has: page.locator('.tab-label', { hasText: title }) });

/** The labels of the tabs inside `scope`, such as one row of the bar, in its order. */
export const tabLabelsIn = (scope: Locator): Locator => scope.locator('.tab .tab-label');

/** Every tab's label, in the bar's order. */
export const tabLabels = (page: Page): Locator => tabLabelsIn(page.locator('#tabbar'));

/** The tab label that holds `title`: what a click on a tab presses. */
export const tabLabel = (page: Page, title: string): Locator => tabLabels(page).filter({ hasText: title });

/** Every row of the tab bar, a project's own and one per group with tabs open, in the bar's order. */
export const tabBarRows = (page: Page): Locator => page.locator('#tabbar > .tab-project');

// The names in the bar, as selectors as well as finders: a row is found by the name it holds, which a filter looks for inside the row, where a finder starting at `#tabbar` finds nothing.
const PROJECT_NAME = '.tab-project-label';
const GROUP_NAME = '.tab-group-label';

/** Every project's name in the tab bar, which it shows in All. */
export const tabBarProjects = (page: Page): Locator => page.locator(`#tabbar ${PROJECT_NAME}`);

/** The tab bar's name for the project named exactly `name`: a jump to its heading. */
export const tabBarProject = (page: Page, name: string): Locator => tabBarProjects(page).filter({ hasText: new RegExp(`^${name}$`) });

/** That project's own row of the tab bar, holding its tabs that are in no group. */
export const tabBarProjectRow = (page: Page, name: string): Locator => tabBarRows(page).filter({ has: page.locator(PROJECT_NAME, { hasText: new RegExp(`^${name}$`) }) });

/** Every group's name in the tab bar. */
export const tabBarGroups = (page: Page): Locator => page.locator(`#tabbar ${GROUP_NAME}`);

/** The tab bar's name for the group named exactly `name`: a jump to its heading. */
export const tabBarGroup = (page: Page, name: string): Locator => tabBarGroups(page).filter({ hasText: new RegExp(`^${name}$`) });

/** That group's row of the tab bar, holding its tabs. */
export const tabBarGroupRow = (page: Page, name: string): Locator => tabBarRows(page).filter({ has: page.locator(GROUP_NAME, { hasText: new RegExp(`^${name}$`) }) });

/** The tab bar's fold: the chevron on the line under it that folds it to the row of the tab on show and opens it again, with its dot for the tabs it hides. */
export const tabBarFold = (page: Page): Locator => page.locator('#tabbar-fold');

/** Every tab a panel shows in its header, in order. */
export const panelTabs = (page: Page): Locator => page.locator('.panel-tabs .tab');

/** The panel tab whose label reads exactly `name`. */
export const panelTab = (page: Page, name: string): Locator => panelTabs(page).filter({ has: page.locator('.tab-label', { hasText: new RegExp(`^${name}$`) }) });

/** Every panel tab's label, in order. */
export const panelTabLabels = (page: Page): Locator => page.locator('.panel-tabs .tab .tab-label');

/** Every row of a panel's tabs, where they are shown by project. */
export const panelTabRows = (page: Page): Locator => page.locator('.panel-tabs > .tab-project');

/** The `+` after a panel's last tab. */
export const panelTabAdd = (page: Page): Locator => page.locator('.panel-tabs-add');

/** The New terminal button on the line a terminal panel with no tab on show shows instead of a shell. */
export const newTerminal = (page: Page): Locator => page.locator('.panel-body .pane-placeholder:visible').getByRole('button', { name: 'New terminal' });

/** A line of the history that opens into more, found by its line reading exactly `label`: the line itself, which is what opens and folds it, and what it opens into. */
export const historyFold = (page: Page, label: string): { head: Locator; body: Locator } => {
  const fold = page.locator('.exchange-fold', { has: page.locator('> .exchange-fold-head', { hasText: new RegExp(`^${label}$`) }) });
  return { head: fold.locator('> .exchange-fold-head'), body: fold.locator('> .exchange-fold-body') };
};

/** The row of a list panel whose text holds `text`. */
export const panelRow = (page: Page, text: string): Locator => page.locator('.list-row', { hasText: text });
