import type { Locator, Page } from '@playwright/test';
import { HOME, session } from '../../../../support/fixture';
import { expect, test } from '../../../../support/harness';
import { pickView, row, rowMark, titles } from '../../../../support/window';
import { linkPage, PAGE, TICKET, ticketsReport, type TestTicket } from '../../../../../tickets';
import { SHELF_GROUPING } from '../../../../plugins/shelves';
import { onStandIns } from '../../../../plugins/stand-ins';

// What a session touches, links of two kinds, drawn side by side on one row, in its menus and in queries, each kind as its plugin declares it (docs/architecture/sessions.md § Links): the tickets fixture's `ticket`, with roles, a standing and its links in the row's tooltip, and its `page`, plain, each page opening in the Editor.
const MINUTE = 60_000;
const page = (name: string, title: string, seq: number | null): ReturnType<typeof linkPage> & { source: string } => ({ ...linkPage(`https://pages.acme.test/${name}`, `${HOME}/pad/${name}.html`, '2026-12-01T10:00:00.000Z', title, seq), source: `${HOME}/pad/${name}.html` });
const failing: TestTicket = { n: 12, title: 'Faster parser', role: 'owner', settled: false, state: ['open', 'failing'], details: ['other/tickets', { standing: true }] };

const mockup = page('mockup', 'Panel Mockup', 2);
const early = page('early', 'Early Page', null);
const both = session({ id: '00000000-0000-4000-8000-0000000000c1', title: 'Touched both', goneFiles: [early.source] });
const ticketOnly = session({ id: '00000000-0000-4000-8000-0000000000c2', title: 'Touched a ticket' });
const pageOnly = session({ id: '00000000-0000-4000-8000-0000000000c3', title: 'Touched a page' });
const none = session({ id: '00000000-0000-4000-8000-0000000000c4', title: 'Touched nothing' });
const all = [both, ticketOnly, pageOnly, none];
const fixture = {
  sessions: all,
  pluginLinks: [
    ticketsReport(
      {
        [both.id]: [{ n: 7, title: 'Ship it', role: 'owner', settled: true, state: ['done'], details: ['acme/tickets', { standing: true, at: '2026-09-29T12:02:00Z' }] }, failing],
        [ticketOnly.id]: [{ n: 3, title: 'Old idea', role: 'watcher', settled: true, state: ['dropped'], details: ['acme/tickets', { standing: true, at: '2026-09-28T09:00:00Z' }] }],
      },
      null,
      { [both.id]: [mockup, early], [pageOnly.id]: [page('single', 'Single Page', 1)] },
    ),
  ],
  history: Object.fromEntries(all.map((s) => [s.id, []])),
  diskFiles: [mockup.source],
};
const ACTIVE = Date.parse(both.lastActivity);

type Mark = { hidden: true } | { text: string; classes: string; tooltip: string | null };

/** A mark as drawn: hidden, or its text, its classes and its tooltip. */
const markOf = (mark: Locator): Promise<Mark> =>
  mark.evaluate((el): Mark => ((el as HTMLElement).hidden ? { hidden: true } : { text: el.textContent, classes: el.getAttribute('class') ?? '', tooltip: el.getAttribute('data-tooltip') }));

const ticketMark = (text: string, tone: string, tooltip: string): Mark => ({ text, classes: `menu-badge acme--tickets--ticket-badge link-ink tone-${tone}`, tooltip });
const pageMark = (text: string, tooltip: string): Mark => ({ text, classes: 'menu-badge acme--tickets--page-badge', tooltip });
const HIDDEN: Mark = { hidden: true };

/** The items of the menu open on top, each its parts' classes and words, and the label of the button at its end where it has one. */
const menuOnTop = (page: Page): Promise<{ parts: [string, string][]; trail: string | null }[]> =>
  page.locator('.kebab-menu').last().evaluate((menu) =>
    [...menu.querySelectorAll('button.menu-row')].map((button) => ({
      parts: [...button.children].map((part): [string, string] => [part.getAttribute('class') ?? '', part.textContent]),
      trail: button.parentElement?.classList.contains('menu-row-pair') ? (button.nextElementSibling?.getAttribute('aria-label') ?? null) : null,
    })),
  );

async function closeMenus(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await page.mouse.click(1, 1);
  await expect(page.locator('.kebab-menu')).toHaveCount(0);
}

test('a row draws a mark for each kind, each its own count, colour and tooltip', async ({ app, page: on }) => {
  await app.boot(fixture);
  await expect(rowMark(on, both.title, TICKET)).toHaveClass(/tone-danger/);
  const marks = async (title: string): Promise<unknown> => ({ ticket: await markOf(rowMark(on, title, TICKET)), page: await markOf(rowMark(on, title, PAGE)) });
  expect({ both: await marks(both.title), ticketOnly: await marks(ticketOnly.title), pageOnly: await marks(pageOnly.title), none: await marks(none.title) }).toEqual({
    both: {
      ticket: ticketMark('2', 'danger', '2 tickets named in this session — 1 with failing checks — click to list them'),
      page: pageMark('2', '2 pages written in this session — click to list them'),
    },
    ticketOnly: { ticket: ticketMark('1', 'muted', '1 ticket named in this session — 1 dropped — click to list them'), page: HIDDEN },
    pageOnly: { ticket: HIDDEN, page: pageMark('1', '1 page written in this session — click to list them') },
    none: { ticket: HIDDEN, page: HIDDEN },
  });
});

test("each mark lists its own kind, and the session's options list both, alike from the row and from the tab", async ({ app, page: on }) => {
  await app.boot({ ...fixture, openSessions: [both.id] });
  await expect(rowMark(on, both.title, TICKET)).toHaveClass(/tone-danger/);

  await rowMark(on, both.title, TICKET).click();
  const ticketList = await menuOnTop(on);
  await closeMenus(on);
  await rowMark(on, both.title, PAGE).click();
  const pageList = await menuOnTop(on);
  await closeMenus(on);
  expect({ ticketList, pageList }).toEqual({
    ticketList: [
      { parts: [['nudge link-dot link-ink tone-muted', ''], ['menu-item-label', 'T-7 · Ship it'], ['menu-item-detail', 'acme/tickets · done di 29 sep, 14:02']], trail: null },
      { parts: [['nudge link-dot link-ink tone-danger', ''], ['menu-item-label', 'T-12 · Faster parser'], ['menu-item-detail', 'other/tickets · checks failing']], trail: null },
    ],
    pageList: [
      { parts: [['menu-item-label', 'Panel Mockup · v2']], trail: 'Open in browser' },
      { parts: [['menu-item-label muted', 'Early Page']], trail: 'Open in browser' },
    ],
  });

  for (const kebab of [row(on, both.title).locator('.session-kebab'), on.locator('.tab', { hasText: both.title }).locator('.tab-kebab')]) {
    await kebab.click();
    const labels = await on.locator('.kebab-menu').last().locator('.menu-item-label').allTextContents();
    expect(labels.filter((label) => /^(Tickets|Pages)/.test(label))).toEqual(['Tickets (2)', 'Pages (2)']);
    await on.locator('.kebab-menu button', { hasText: 'Tickets (2)' }).click();
    expect(await menuOnTop(on)).toEqual(ticketList);
    await on.locator('.kebab-menu button', { hasText: 'Pages (2)' }).click();
    expect(await menuOnTop(on)).toEqual(pageList);
    await closeMenus(on);
  }
});

test("a row's tooltip names the links of a kind that says so, with what its plugin knows of them, and not the others", async ({ app, page: on }) => {
  await on.clock.install({ time: ACTIVE + 5 * MINUTE });
  await app.boot(fixture);
  await expect(rowMark(on, both.title, TICKET)).toHaveClass(/tone-danger/);
  expect((await row(on, both.title).getAttribute('data-tooltip'))?.split('\n')).toEqual([
    'Touched both',
    '5 min ago · Opus 5.5',
    'Last active: wo 30 sep, 10:00',
    'T-7 · Ship it — acme/tickets · done di 29 sep, 14:02',
    'T-12 · Faster parser — other/tickets · checks failing',
  ]);
});

test('has:, is:ready-to-finish and free words find sessions by their links', async ({ app, page: on }) => {
  await app.boot(fixture);
  await expect(rowMark(on, both.title, TICKET)).toHaveClass(/tone-danger/);
  const found: Record<string, string[]> = {};
  for (const query of [`has:${TICKET}`, `has:${PAGE}`, 'is:ready-to-finish', 'faster', 'T-12', 'mockup']) {
    await on.locator('#search').fill(query);
    await expect(on.locator('#search')).toHaveValue(query);
    found[query] = await titles(on).allTextContents();
  }
  expect(found).toEqual({
    [`has:${TICKET}`]: [both.title, ticketOnly.title],
    [`has:${PAGE}`]: [both.title, pageOnly.title],
    'is:ready-to-finish': [ticketOnly.title],
    faster: [both.title],
    'T-12': [both.title],
    // A page's title is no free word, since its kind says none.
    mockup: [],
  });
});

test("a section that leaves out a kind's mark leaves out that kind's alone, and the view card names it by what the kind calls its links", async ({ app, page: on }) => {
  const quiet = { id: 'quiet', name: 'Quiet', query: '', sections: [{ id: 'all', name: 'All', query: '', sort: 'activity', lines: 'time', hides: [TICKET] }] };
  await app.boot({ ...fixture, yourViews: [{ name: 'quiet.jsonc', json: quiet }] });
  await pickView(on, 'Quiet');
  await expect(rowMark(on, both.title, PAGE)).toBeVisible();
  await expect(rowMark(on, both.title, TICKET)).toBeHidden();
  await on.locator('#view-card-toggle').click();
  await expect(on.locator('#view-card .view-card-section')).toContainText('Leaves outtickets');
});

test("the query's help lists has:'s values and a kind's fields among the fields, in their order", async ({ app, page: on }) => {
  await app.boot({ ...fixture, ...onStandIns({ shelves: [] }) });
  await on.locator('#filter-toggle').click();
  await on.locator('#filters-card #query-help > summary').click();
  const help = on.locator('#filters-card #query-help');
  await expect(help.locator('h3')).toHaveText(['Syntax', 'Fields']);
  const fields = (await help.locator('tr code').allTextContents()).filter((code) => /^[\w./-]+:$/.test(code));
  const has = await help.locator('tr', { has: on.locator('code', { hasText: /^has:$/ }) }).locator('.query-help-value').allTextContents();
  const pills = await on.locator('.facet-pills button').allTextContents();
  expect({ fields, has, pills }).toEqual({
    fields: ['is:', 'has:', 'status:', 'needs:', 'project:', `${SHELF_GROUPING.name}:`, 'title:', 'active:', `${TICKET}:`, `${TICKET}.state:`],
    has: [TICKET, PAGE],
    pills: ['Running', 'Ticket', 'Page', 'Siblings', 'Working', 'Worktree', 'Folder gone', 'Any', 'Today', '7d', '30d', 'Custom', 'Pick a start and end date'],
  });
});
