import type { Locator, Page } from '@playwright/test';
import type { SessionSummary } from '../../../../../../src/shared/types';
import { TICKET, TICKETS, ticketsReport, type TestTicket } from '../../../../../tickets';
import { session, settingsFileWith } from '../../../../support/fixture';
import { expect, test } from '../../../../support/harness';
import { lookOf, token } from '../../../../support/looks';
import { needsYouFile } from '../../../../support/needs-you';
import { row, rowMark, tab } from '../../../../support/window';

// A session's mark for a kind of link takes the colour its links roll up to by the kind's standing, and its tooltip says what set it, from what the plugin tells of each link.
// Each ticket's line under it in a list is its queue, then what the kind's standing says of it, as the plugin tells it.
const QUEUE = { details: ['acme/queue', { standing: true as const }] };
const owned = (n: number, ...state: string[]): TestTicket => ({ n, role: 'owner', state, ...QUEUE });
const watched = (n: number, ...state: string[]): TestTicket => ({ n, role: 'watcher', state, ...QUEUE });

const marked = (id: string, title: string): SessionSummary => session({ id: `00000000-0000-4000-8000-0000000000f${id}`, title });
const failing = marked('1', 'Failing beside done');
const rejected = marked('2', 'Sent back');
const ready = marked('3', 'Ready for review');
const waiting = marked('4', 'Open ticket');
const done = marked('5', 'All done');
const none = marked('c', 'Linked none');
const linked: Record<string, TestTicket[]> = { [failing.id]: [owned(12, 'failing'), owned(7, 'done')], [rejected.id]: [owned(3, 'rejected')], [ready.id]: [owned(4, 'review')], [waiting.id]: [owned(5, 'open')], [done.id]: [owned(6, 'done'), owned(8, 'dropped')] };
const sessions = [failing, rejected, ready, waiting, done];
const states = { sessions, history: Object.fromEntries(sessions.map((s) => [s.id, []])), pluginLinks: [ticketsReport(linked)] };
const mark = (on: Page, title: string): Locator => rowMark(on, title, TICKET);

test("a session's mark takes the colour its links roll up to, outline and count alike, and its tooltip says what set it", async ({ app, page: on }) => {
  await app.boot(states);
  const expected: [title: string, colour: string, says: string][] = [
    [failing.title, '--failed', '2 tickets named in this session — 1 with failing checks — click to list them'],
    [rejected.title, '--waiting', '1 ticket named in this session — 1 sent back — click to list them'],
    [ready.title, '--ready', '1 ticket named in this session — 1 ready for review — click to list them'],
    [waiting.title, '--accent', '1 ticket named in this session — 1 open — click to list them'],
    [done.title, '--muted', '2 tickets named in this session — 1 done, 1 dropped — click to list them'],
  ];
  for (const [title, colour, says] of expected) {
    await expect(mark(on, title)).toHaveAttribute('data-tooltip', says);
    const look = await lookOf(mark(on, title));
    expect(look.color).toBe(await token(on, colour));
    expect(look.border).toBe(await token(on, colour));
  }
});

test("a mark fills with its own colour on hover, as the accent's fills", async ({ app, page: on }) => {
  await app.boot(states);
  await mark(on, failing.title).hover();
  expect((await lookOf(mark(on, failing.title))).background).toBe(await token(on, '--failed'));
  await mark(on, done.title).hover();
  expect((await lookOf(mark(on, done.title))).background).toBe(await token(on, '--muted'));
});

test('when the plugin could not tell, every mark keeps the accent and says why, whatever it last knew', async ({ app, page: on }) => {
  await app.boot({ ...states, pluginLinks: [ticketsReport(linked, 'The tracker did not answer')] });
  await expect(mark(on, failing.title)).toHaveAttribute('data-tooltip', '2 tickets named in this session — no status: The tracker did not answer — click to list them');
  expect((await lookOf(mark(on, failing.title))).color).toBe(await token(on, '--accent'));
  expect((await lookOf(mark(on, done.title))).color).toBe(await token(on, '--accent'));
});

test("a mark follows the plugin's next run", async ({ app, page: on }) => {
  await app.boot({ ...states, pluginLinks: [ticketsReport({ ...linked, [failing.id]: [owned(12, 'stale'), owned(7, 'done')] })] });
  await expect(mark(on, failing.title)).toHaveAttribute('data-tooltip', '2 tickets named in this session — 1 stale — click to list them');
  await app.emit('onPluginLinks', [ticketsReport(linked)]);
  await expect(mark(on, failing.title)).toHaveAttribute('data-tooltip', '2 tickets named in this session — 1 with failing checks — click to list them');
  expect((await lookOf(mark(on, failing.title))).color).toBe(await token(on, '--failed'));
});

const items = (on: Page, menu = '.kebab-menu'): Locator => on.locator(`${menu} button`);
const dotColours = (list: Locator): Promise<string[]> => list.locator('.nudge').evaluateAll((dots) => dots.map((dot) => getComputedStyle(dot).backgroundColor));
/** Each item's two lines: the link's name, and what is said of it under it, null where nothing is. */
const lines = (list: Locator): Promise<[string | null, string | null][]> =>
  list.evaluateAll((buttons) => buttons.map((button) => [button.querySelector('.menu-item-label')?.textContent ?? null, button.querySelector('.menu-item-detail')?.textContent ?? null]));

test("each link in a mark's list and in a tab's options says its standing on a line under it, led by a dot in its own ink", async ({ app, page: on }) => {
  await app.boot({ ...states, openSessions: [failing.id] });
  await mark(on, failing.title).click();
  await expect(items(on)).toHaveCount(2);
  expect(await lines(items(on))).toEqual([
    ['T-12', 'acme/queue · checks failing'],
    ['T-7', 'acme/queue · done'],
  ]);
  expect(await dotColours(items(on))).toEqual([await token(on, '--failed'), await token(on, '--muted')]);
  await mark(on, failing.title).click();

  await tab(on, failing.title).locator('.tab-kebab').click();
  await on.locator('.kebab-menu button', { hasText: 'Tickets (2)' }).click();
  const submenu = items(on, '.kebab-menu.submenu');
  await expect(submenu).toHaveCount(2);
  expect(await lines(submenu)).toEqual([
    ['T-12', 'acme/queue · checks failing'],
    ['T-7', 'acme/queue · done'],
  ]);
  expect(await dotColours(submenu)).toEqual([await token(on, '--failed'), await token(on, '--muted')]);
});

test('each link in a list says when its standing came about, and since when it holds another state, where the plugin says so', async ({ app, page: on }) => {
  await on.clock.setFixedTime(new Date(2026, 10, 12, 15, 0));
  const dated = marked('7', 'Dated tickets');
  const tickets = [
    { ...owned(21, 'done'), details: ['acme/queue', { standing: true as const, at: '2026-11-09T13:02:00Z' }] },
    { ...owned(22, 'open'), details: ['acme/queue', { standing: true as const }, { text: 'open since', at: '2026-11-10T07:30:00Z' }] },
    owned(23, 'dropped'),
  ];
  await app.boot({ sessions: [dated], history: { [dated.id]: [] }, pluginLinks: [ticketsReport({ [dated.id]: tickets })] });
  await mark(on, dated.title).click();
  await expect(items(on)).toHaveCount(3);
  // The window's time zone is Amsterdam's, an hour past UTC in November.
  expect(await lines(items(on))).toEqual([
    ['T-21', 'acme/queue · done ma 9 nov, 14:02'],
    ['T-22', 'acme/queue · open · open since di 10 nov, 08:30'],
    ['T-23', 'acme/queue · dropped'],
  ]);
});

// Whose turn a link's state is follows the needs-you types' roles: as the fixture declares them, blocked, failing, sent back and ready for review are the owner's, and a new comment is the watcher's.
const theirs = marked('8', 'Theirs to unblock');
const yoursAgain = marked('9', 'Yours to read again');
const turns = { sessions: [theirs, yoursAgain], history: { [theirs.id]: [], [yoursAgain.id]: [] }, pluginLinks: [ticketsReport({ [theirs.id]: [watched(30, 'blocked')], [yoursAgain.id]: [watched(31, 'commented'), watched(30, 'blocked')] })] };

test("a link whose state is another's to act on keeps the accent and says who it waits on", async ({ app, page: on }) => {
  await app.boot(turns);
  await expect(mark(on, theirs.title)).toHaveAttribute('data-tooltip', '1 ticket named in this session — 1 waiting on the owner — click to list them');
  expect((await lookOf(mark(on, theirs.title))).color).toBe(await token(on, '--accent'));
  await mark(on, theirs.title).click();
  expect(await lines(items(on))).toEqual([['T-30', 'acme/queue · blocked · waiting on the owner']]);
  expect(await dotColours(items(on))).toEqual([await token(on, '--accent')]);
});

test('a link yours to act on again takes the colour of the needs-you type that says so, on its mark and its dot, and follows a look set for that type', async ({ app, page: on }) => {
  await app.boot({ ...turns, settings: settingsFileWith('settings.json', { looks: { [`${TICKETS}/ticket.commented`]: { colour: '#123456' } } }) });
  await expect(mark(on, yoursAgain.title)).toHaveAttribute('data-tooltip', '2 tickets named in this session — 1 with a comment — click to list them');
  expect((await lookOf(mark(on, yoursAgain.title))).color).toBe('rgb(18, 52, 86)');
  await mark(on, yoursAgain.title).click();
  expect(await lines(items(on))).toEqual([
    ['T-31', 'acme/queue · commented'],
    ['T-30', 'acme/queue · blocked · waiting on the owner'],
  ]);
  expect(await dotColours(items(on))).toEqual(['rgb(18, 52, 86)', await token(on, '--accent')]);
  // The dot takes the look's colour alone: a needs-you look pulses, a link's dot in a menu stays still.
  expect(await items(on).first().locator('.nudge').evaluate((dot) => getComputedStyle(dot).animationName)).toBe('none');
});

test('a ticket you watch that is ready for review turns green once its type fires for watchers too', async ({ app, page: on }) => {
  const reviewed = marked('a', 'Theirs ready');
  await app.boot({ sessions: [reviewed], history: { [reviewed.id]: [] }, pluginLinks: [ticketsReport({ [reviewed.id]: [watched(32, 'review')] })] });
  await expect(mark(on, reviewed.title)).toHaveAttribute('data-tooltip', '1 ticket named in this session — 1 waiting on the owner — click to list them');
  await app.settingsOnDisk(needsYouFile({ [`${TICKETS}/ticket.review`]: { roles: ['owner', 'watcher'] } }));
  await expect(mark(on, reviewed.title)).toHaveAttribute('data-tooltip', '1 ticket named in this session — 1 ready for review — click to list them');
  expect((await lookOf(mark(on, reviewed.title))).color).toBe(await token(on, '--ready'));
});

test('a link the plugin knows nothing of is listed by its name alone, with a hollow dot', async ({ app, page: on }) => {
  await app.boot({ ...states, pluginLinks: [{ ...ticketsReport(linked), known: {} }] });
  await mark(on, failing.title).click();
  await expect(items(on)).toHaveCount(2);
  expect(await lines(items(on))).toEqual([
    ['T-12', null],
    ['T-7', null],
  ]);
  await expect(items(on).locator('.nudge')).toHaveClass(['nudge single', 'nudge single']);
});

test('while the plugin could not tell, every link is listed as one it knows nothing of, whatever it last knew', async ({ app, page: on }) => {
  await app.boot({ ...states, pluginLinks: [ticketsReport(linked, 'The tracker did not answer')] });
  await mark(on, failing.title).click();
  await expect(items(on)).toHaveCount(2);
  expect(await lines(items(on))).toEqual([
    ['T-12', null],
    ['T-7', null],
  ]);
  await expect(items(on).locator('.nudge')).toHaveClass(['nudge single', 'nudge single']);
});

const titled = marked('b', 'Titled tickets');
const longTitle = `A title long enough to wrap in a menu ${'that is at most 300px wide '.repeat(2)}`.trim();
const titledFixture = { sessions: [titled, none], history: { [titled.id]: [], [none.id]: [] }, pluginLinks: [ticketsReport({ [titled.id]: [{ ...owned(21, 'open'), title: 'Scheduler tick per host' }, { ...watched(22, 'done'), title: longTitle }] })] };

test('a link is listed by its name and title, a long one wrapping rather than cut', async ({ app, page: on }) => {
  await app.boot(titledFixture);
  await mark(on, titled.title).click();
  await expect(items(on)).toHaveCount(2);
  expect(await lines(items(on))).toEqual([
    ['T-21 · Scheduler tick per host', 'acme/queue · open'],
    [`T-22 · ${longTitle}`, 'acme/queue · done'],
  ]);
  const cut = await items(on).evaluateAll((buttons) => buttons.flatMap((button) => [...button.querySelectorAll<HTMLElement>('.menu-item-label')]).filter((line) => line.scrollWidth > line.clientWidth).length);
  expect(cut).toBe(0);
  const heights = await items(on).locator('.menu-item-label').evaluateAll((labels) => labels.map((label) => label.getBoundingClientRect().height));
  // The long title takes more than the one line the short one does.
  expect(heights[1]).toBeGreaterThan(1.5 * heights[0]);
});

test("typing words of a linked link's title finds its session", async ({ app, page: on }) => {
  await app.boot(titledFixture);
  await expect(row(on, none.title)).toBeVisible();
  await on.locator('#filter-toggle').click();
  await on.locator('#search').fill('tick per host');
  await expect(row(on, none.title)).toBeHidden();
  await expect(row(on, titled.title)).toBeVisible();
});
