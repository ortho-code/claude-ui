import type { Locator, Page } from '@playwright/test';
import { PROJECT, session, settingsFileWith } from '../../../support/fixture';
import { expect, GROUP_MOVE, test } from '../../../support/harness';
import { PARENTS_ITEMS } from '../../../../../src/shared/plugins/parents';

/** The parents plugin's New session from here, by full name. */
const PARENTS_NEW_FROM_HERE = PARENTS_ITEMS.get('new-from-here')!;
import { row, tab } from '../../../support/window';
import { bootList, row as listRow } from '../list/list';

// `sessionActions` in settings.json reshapes a session's menu the same on its row, its tab and a list panel's row: places in its order, a place of its own, items moved and hidden (docs/guide/settings.md).

const fixing = session({ title: 'Fix the importer' });
const reshaped = settingsFileWith('settings.json', {
  sessionActions: { places: [{ id: 'mine', items: [GROUP_MOVE, 'fork'] }, { id: 'leave' }, { id: 'organise', rule: true }], hidden: ['pin', PARENTS_NEW_FROM_HERE] },
});
const setup = { sessions: [fixing], openSessions: [fixing.id], history: { [fixing.id]: [] }, groupState: { groups: [{ id: 'g-bugs', name: 'Bugs', repoRoot: PROJECT }], groupOf: {} }, settings: reshaped };

/** The menu's items and rules, a rule as `—`, after its header and the rule under it. */
const drawn = (page: Page): Promise<string[]> =>
  page
    .locator('.kebab-menu:not(.submenu)')
    .first()
    .evaluate((menu) => [...menu.querySelectorAll('button.menu-row, .menu-separator')].map((el) => (el.classList.contains('menu-separator') ? '—' : el.textContent.trim())).slice(1));

/** The menu as reshaped on `surface`, its tab cold and unavailable items hidden as by default: mine, leave, then organise below a rule, and open, linked and copy after them, which the setting leaves out. */
const expected = (surface: 'row' | 'tab' | 'panel'): string[] => [
  'Move to group',
  'Fork this session',
  ...(surface === 'row' ? ['Select…'] : []),
  '—',
  'Close tab',
  'Finished',
  '—',
  'Make parent',
  'Open',
  ...(surface === 'row' ? [] : ['Show in list']),
];

const kebabs: Record<'row' | 'tab', (page: Page) => Locator> = {
  row: (page) => row(page, fixing.title).locator('.session-kebab'),
  tab: (page) => tab(page, fixing.title).locator('.tab-kebab'),
};

for (const surface of ['row', 'tab'] as const) {
  test(`sessionActions reshapes a session's menu on its ${surface}: its places in order, a place of its own, items moved and hidden`, async ({ app, page }) => {
    await app.boot(setup);
    await kebabs[surface](page).click();
    expect(await drawn(page)).toEqual(expected(surface));
  });
}

test("Select… keeps its spot where leave sits when every item of leave is hidden", async ({ app, page }) => {
  await app.boot({ ...setup, settings: settingsFileWith('settings.json', { sessionActions: { places: [{ id: 'leave' }, { id: 'open' }], hidden: ['stop', 'claude-ui/tabs/close', 'finish'] } }) });
  await kebabs.row(page).click();
  expect((await drawn(page)).slice(0, 2)).toEqual(['Select…', 'Open']);
});

test("sessionActions reshapes the menu on a list panel's row naming the session the same", async ({ app, page }) => {
  await bootList(app, page, { version: 1, sections: [{ items: [{ key: 'r', text: 'The row', session: fixing.id }] }] }, { more: setup });
  await listRow(page, 'The row').locator('.list-kebab').click();
  expect(await drawn(page)).toEqual(expected('panel'));
});
