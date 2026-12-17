import type { Locator, Page } from '@playwright/test';
import { DIMMED, PROJECT, session } from '../../../support/fixture';
import { expect, test } from '../../../support/harness';
import { row, tab } from '../../../support/window';
import { bootList, row as listRow } from '../list/list';

// A session's menu holds the same items in the same order on its row, its tab and a list panel's row naming it, each surface leaving out only the item that would be itself (docs/architecture/claude.md § A session's menu holds everything about it).

const fixing = session({ title: 'Fix the importer' });
const setup = {
  sessions: [fixing],
  openSessions: [fixing.id],
  history: { [fixing.id]: [] },
  groupState: { groups: [{ id: 'g-bugs', name: 'Bugs', repoRoot: PROJECT }], groupOf: {} },
  settings: DIMMED,
};

const menuItems = (page: Page): Locator => page.locator('.kebab-menu:not(.submenu) button.menu-row');

/** Every item of a session's menu on `surface`, the unavailable ones dimmed among them, in order; its tab is cold, so the tab offers Open too. */
const items = (surface: 'row' | 'tab' | 'panel'): string[] => [
  'Open',
  ...(surface === 'row' ? [] : ['Show in list']),
  'Fork this session',
  'New session from here',
  'Pin in list',
  'Mark as read',
  'Clear needs you',
  'Set aside…',
  'Clear set aside',
  'Add note…',
  'Move to group',
  'Make parent',
  'Attach to a parent',
  'Copy session id (00000000)',
  ...(surface === 'row' ? ['Select…'] : []),
  'Stop session',
  'Close tab',
  'Finished',
];

test("a session's menu on its row holds every item in order", async ({ app, page }) => {
  await app.boot(setup);
  await row(page, fixing.title).locator('.session-kebab').click();
  await expect(menuItems(page)).toHaveText(items('row'));
});

test("a session's menu on its tab holds every item in order, as its row's", async ({ app, page }) => {
  await app.boot(setup);
  await tab(page, fixing.title).locator('.tab-kebab').click();
  await expect(menuItems(page)).toHaveText(items('tab'));
});

test("a session's menu on a list panel's row naming it holds every item in order, as its row's", async ({ app, page }) => {
  await bootList(app, page, { version: 1, sections: [{ items: [{ key: 'r', text: 'The row', session: fixing.id }] }] }, { more: setup });
  await listRow(page, 'The row').locator('.list-kebab').click();
  await expect(menuItems(page)).toHaveText(items('panel'));
});
