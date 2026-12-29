import type { Page } from '@playwright/test';
import type { SessionsSnapshot } from '../../../../../src/renderer/panels/snapshot';
import type { PluginLinks } from '../../../../../src/shared/plugins/stored-link';
import type { NeedsYou } from '../../../../../src/shared/types';
import { kindManifest, pluginReport } from '../../../../plugins';
import { TICKET, TICKETS, ticketsReport } from '../../../../tickets';
import { PROJECT, session } from '../../../support/fixture';
import { type App, expect, test } from '../../../support/harness';
import { needsYouFile } from '../../../support/needs-you';
import { row, tabLabel } from '../../../support/window';
import { runs } from '../../layout/layout';
import { bootList, print, type PrintedList } from './list';
import { onStandIns } from '../../../plugins/stand-ins';

// A list panel's run is given the sessions the app has, in a file of its own, and `watch: sessions` runs it again once that would say something new (docs/panel-types.md § The sessions).
const asked = session({ id: '00000000-0000-4000-8000-0000000000b2', title: 'Review #1' });
const quiet = session({ id: '00000000-0000-4000-8000-0000000000b1', title: '', firstMessage: 'Speed up the search' });
const shelved = session({ id: '00000000-0000-4000-8000-0000000000b3', title: 'Archived' });
/** The tickets fixture's needs-you types these checks mark, by their full names. */
const DONE = `${TICKETS}/ticket.done` as const;
const BLOCKED = `${TICKETS}/ticket.blocked` as const;
const FAILING = `${TICKETS}/ticket.failing` as const;
const REASON = { type: DONE, at: 1_000, link: { kind: TICKET, key: 'T-1' } };
const SET_ASIDE = { due: null, at: 2_000 };
/** The set-aside plugin's part beside a session, which the sessions file's setAside is read from until the list contract's next version. */
const setAsidePart = { 'claude-ui/set-aside': { [quiet.id]: { ...SET_ASIDE, holds: SET_ASIDE.at } } };
/** A plugin's hold on sessions' reasons, read from its part beside each session. */
const HOLDS = [{ plugin: 'acme/later', from: '/holds' }];
const more = {
  sessions: [asked, quiet, shelved],
  finished: { [shelved.id]: 1 },
  statuses: { [asked.id]: 'waiting', [quiet.id]: 'start' },
  needsYou: { [asked.id]: [REASON] },
  ...onStandIns({ shelves: [{ id: 'g1', name: 'Reviews', project: PROJECT }], on: { [asked.id]: 'g1' } }, { sessionData: setAsidePart }),
  // The tickets plugin telling of the session's two tickets.
  pluginLinks: [
    ticketsReport({
      [asked.id]: [
        { n: 1, role: 'owner', settled: true, state: ['done'] },
        { n: 2, title: 'Scheduler tick per host', role: 'watcher', settled: false, state: ['open', { value: 'commented', tokens: ['c2'] }, 'review'] },
      ],
    }),
  ],
  history: { [asked.id]: [], [quiet.id]: [], [shelved.id]: [] },
};
const LIST: PrintedList = { version: 1, sections: [{ items: [{ key: 'one', text: 'One' }] }] };

const snapshotOf = async (app: App, index: number): Promise<SessionsSnapshot> => JSON.parse((await runs(app, 'changes'))[index].sessions ?? 'null') as SessionsSnapshot;

// A ticket is given as a link of kind ticket, with what the tickets plugin tells of it.
test('a run is given every session not finished, by id, with its title, project, group, status, read mark, whether it asks and runs, needs-you and set-aside marks and links', async ({ app, page }) => {
  await bootList(app, page, LIST, { more });
  // Pressed until the plugin's links, which the first run may come before, are in the snapshot.
  await expect
    .poll(async () => {
      await page.getByRole('button', { name: 'Refresh' }).click();
      return (await snapshotOf(app, -1 + (await runs(app, 'changes')).length)).sessions[1]?.links[0]?.facts.state?.[0];
    })
    .toBe('done');
  const { length } = await runs(app, 'changes');
  expect(await snapshotOf(app, length - 1)).toEqual({
    version: 1,
    sessions: [
      // A status the docs do not name, such as the marker a starting claude sends, is no status.
      // Its rank is null too: the order holds no such status.
      { id: quiet.id, title: 'Speed up the search', project: PROJECT, group: null, status: null, read: false, asks: false, running: false, rank: null, muted: false, needsYou: [], setAside: SET_ASIDE, links: [] },
      // Waiting is first in the default order, over the merge's finish-up.
      { id: asked.id, title: 'Review #1', project: PROJECT, group: { id: 'g1', name: 'Reviews' }, status: 'waiting', read: false, asks: true, running: false, rank: 0, muted: false, needsYou: [{ type: DONE, at: 1_000, link: REASON.link, category: 'finish-up' }], setAside: null,
        links: [
          { kind: TICKET, key: 'T-1', label: 'T-1', opens: { url: 'https://tickets.acme.test/T-1' }, role: 'owner', settled: true, facts: { state: ['done'] } },
          { kind: TICKET, key: 'T-2', label: 'T-2 · Scheduler tick per host', opens: { url: 'https://tickets.acme.test/T-2' }, role: 'watcher', settled: false, facts: { state: ['open', 'commented', 'review'] } },
        ],
      },
    ],
  });
});

const T12 = { kind: TICKET, key: 'T-12', label: 'T-12 · Fix the login', details: [], muted: false, opens: { url: 'https://tracker.example/T-12' }, role: null, settled: null };
const toldOfTicket = (problem: string | null): PluginLinks[] => [pluginReport('acme/tickets', [kindManifest(TICKET)], { [quiet.id]: [T12] }, { problem, known: { [TICKET]: { 'T-12': { role: 'owner', settled: false, facts: { state: ['blocked', { value: 'waiting', tokens: ['T-9'] }] } } } } })];
const linksOfQuiet = async (app: App, page: Page): Promise<SessionsSnapshot['sessions'][number]['links'] | undefined> => {
  await page.getByRole('button', { name: 'Refresh' }).click();
  return (await snapshotOf(app, -1 + (await runs(app, 'changes')).length)).sessions.find((one) => one.id === quiet.id)?.links;
};

test("a session's links of the plugins' kinds are given with what their plugin last told of them, each value as told", async ({ app, page }) => {
  await bootList(app, page, LIST, { more: { ...more, pluginLinks: toldOfTicket(null) } });
  await expect
    .poll(() => linksOfQuiet(app, page))
    .toEqual([{ kind: TICKET, key: 'T-12', label: 'T-12 · Fix the login', opens: { url: 'https://tracker.example/T-12' }, role: 'owner', settled: false, facts: { state: ['blocked', 'waiting'] } }]);
});

test('a link whose plugin cannot tell now is given with no facts, and its role and settling as the session holds them', async ({ app, page }) => {
  await bootList(app, page, LIST, { more: { ...more, pluginLinks: toldOfTicket('The tracker could not be asked') } });
  await expect
    .poll(() => linksOfQuiet(app, page))
    .toEqual([{ kind: TICKET, key: 'T-12', label: 'T-12 · Fix the login', opens: { url: 'https://tracker.example/T-12' }, role: null, settled: null, facts: {} }]);
});

test('a session asks for you as its dot and the switcher count it: waiting, ready or marked, unless read or claude is at work', async ({ app, page }) => {
  const id = (n: number): string => `00000000-0000-4000-8000-0000000000e${n}`;
  const cases = { waiting: id(1), ready: id(2), marked: id(3), busyMarked: id(4), readWaiting: id(5), busy: id(6) };
  const sessions = Object.entries(cases).map(([title, each]) => session({ id: each, title }));
  const mark = [{ type: DONE, at: 1_000, link: { kind: TICKET, key: 'T-9' } }];
  await bootList(app, page, LIST, {
    more: {
      sessions,
      statuses: { [cases.waiting]: 'waiting', [cases.ready]: 'ready', [cases.busyMarked]: 'busy', [cases.readWaiting]: 'waiting', [cases.busy]: 'busy' },
      needsYou: { [cases.marked]: mark, [cases.busyMarked]: mark },
      history: Object.fromEntries(sessions.map((each) => [each.id, []])),
    },
  });
  await row(page, 'readWaiting').locator('.nudge').click();
  await expect(row(page, 'readWaiting').locator('.nudge')).toHaveClass(/\backed\b/);
  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect.poll(async () => (await runs(app, 'changes')).length).toBe(2);
  const { sessions: given } = await snapshotOf(app, 1);
  expect(Object.fromEntries(given.map((each) => [each.id, each.asks]))).toEqual({
    [cases.waiting]: true,
    [cases.ready]: true,
    [cases.marked]: true,
    [cases.busyMarked]: false,
    [cases.readWaiting]: false,
    [cases.busy]: false,
  });
});

/** The snapshot of a Refresh pressed after boot, the second run. */
async function refreshed(app: App, page: Page): Promise<SessionsSnapshot> {
  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect.poll(async () => (await runs(app, 'changes')).length).toBe(2);
  return snapshotOf(app, 1);
}

const ranked = (id: (n: number) => string, names: readonly string[]): ReturnType<typeof session>[] => names.map((title, at) => session({ id: id(at + 1), title }));
const rankId = (n: number): string => `00000000-0000-4000-8000-0000000000c${n}`;
const [conflicted, merged, ready] = ranked(rankId, ['conflicted', 'merged', 'ready']);
const rankFixture = {
  sessions: [conflicted, merged, ready],
  statuses: { [ready.id]: 'ready' },
  needsYou: { [conflicted.id]: [{ type: BLOCKED, at: 1_000, link: { kind: TICKET, key: 'T-3' } }], [merged.id]: [{ type: DONE, at: 1_000, link: { kind: TICKET, key: 'T-4' } }] },
  history: { [conflicted.id]: [], [merged.id]: [], [ready.id]: [] },
};
const ranks = (snapshot: SessionsSnapshot): Record<string, number | null> => Object.fromEntries(snapshot.sessions.map((each) => [each.title, each.rank]));

// A panel sorts by the app's order rather than keeping a copy of it (decided 2026-11-17).
test("a session's rank is where its dot's state stands in the strength order, lower first", async ({ app, page }) => {
  await bootList(app, page, LIST, { more: rankFixture });
  const rank = ranks(await refreshed(app, page));
  expect(rank.conflicted).toBeLessThan(rank.merged!);
  expect(rank.merged).toBeLessThan(rank.ready!);
});

test("a category's order changed in settings changes the ranks it gives", async ({ app, page }) => {
  await bootList(app, page, LIST, { more: { ...rankFixture, settings: needsYouFile({ 'finish-up': { order: 5 } }) } });
  const rank = ranks(await refreshed(app, page));
  expect(rank.merged).toBeLessThan(rank.conflicted!);
});

test("a session's reasons come in the order the app ranks them, its strongest category first", async ({ app, page }) => {
  const both = session({ id: rankId(4), title: 'both' });
  await bootList(app, page, LIST, { more: { sessions: [both], needsYou: { [both.id]: [{ type: DONE, at: 2_000, link: { kind: TICKET, key: 'T-5' } }, { type: FAILING, at: 1_000, link: { kind: TICKET, key: 'T-6' } }] }, history: { [both.id]: [] } } });
  expect((await refreshed(app, page)).sessions[0].needsYou.map((reason) => reason.type)).toEqual([FAILING, DONE]);
});

const mutedId = (n: number): string => `00000000-0000-4000-8000-0000000000d${n}`;
const [before, news, plain] = ranked(mutedId, ['before', 'news', 'plain']);
const MARKED = (at: number): NeedsYou => ({ type: DONE, at, link: { kind: TICKET, key: 'T-7' } });
const mutedFixture = {
  sessions: [before, news, plain],
  needsYou: { [before.id]: [MARKED(1_000)], [news.id]: [MARKED(3_000)], [plain.id]: [MARKED(1_000)] },
  pluginHolds: HOLDS,
  sessionData: { 'acme/later': { [before.id]: { holds: 2_000 }, [news.id]: { holds: 2_000 } } },
  history: { [before.id]: [], [news.id]: [], [plain.id]: [] },
};
const mutes = (snapshot: SessionsSnapshot): Record<string, boolean> => Object.fromEntries(snapshot.sessions.map((each) => [each.title, each.muted]));

test("a session is muted while a plugin's hold holds back its reasons: those up to the hold's moment, news after it showing", async ({ app, page }) => {
  await bootList(app, page, LIST, { more: mutedFixture });
  expect(mutes(await refreshed(app, page))).toEqual({ before: true, news: false, plain: false });
});

test('a hold on every reason mutes news after it too', async ({ app, page }) => {
  await bootList(app, page, LIST, { more: { ...mutedFixture, sessionData: { 'acme/later': { [before.id]: { holds: true }, [news.id]: { holds: true } } } } });
  expect(mutes(await refreshed(app, page))).toEqual({ before: true, news: true, plain: false });
});

test("a muted session's rank gives way to claude's status, as its dot does", async ({ app, page }) => {
  const readyHeld = session({ id: mutedId(4), title: 'readyHeld' });
  const readyOnly = session({ id: mutedId(5), title: 'readyOnly' });
  await bootList(app, page, LIST, {
    more: {
      sessions: [readyHeld, readyOnly],
      statuses: { [readyHeld.id]: 'ready', [readyOnly.id]: 'ready' },
      needsYou: { [readyHeld.id]: [MARKED(1_000)] },
      pluginHolds: HOLDS,
      sessionData: { 'acme/later': { [readyHeld.id]: { holds: 2_000 } } },
      history: { [readyHeld.id]: [], [readyOnly.id]: [] },
    },
  });
  const rank = ranks(await refreshed(app, page));
  expect(rank.readyHeld).toBe(rank.readyOnly);
});

test('a session runs while a tab holds it with its claude started, and not once that claude has gone or without a tab', async ({ app, page }) => {
  const opened = session({ id: '00000000-0000-4000-8000-0000000000f1', title: 'Opened' });
  const closed = session({ id: '00000000-0000-4000-8000-0000000000f2', title: 'Closed' });
  await bootList(app, page, LIST, { more: { sessions: [opened, closed], openSessions: [opened.id], history: { [opened.id]: [], [closed.id]: [] } } });
  const runningNow = async (): Promise<Record<string, boolean>> => {
    const before = (await runs(app, 'changes')).length;
    await page.getByRole('button', { name: 'Refresh' }).click();
    await expect.poll(async () => (await runs(app, 'changes')).length).toBe(before + 1);
    return Object.fromEntries((await snapshotOf(app, before)).sessions.map((each) => [each.id, each.running]));
  };
  expect(await runningNow()).toEqual({ [opened.id]: false, [closed.id]: false });
  await tabLabel(page, opened.title).click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  expect(await runningNow()).toEqual({ [opened.id]: true, [closed.id]: false });
  expect(await app.emit('onTerminalExit', 1, 0)).toBe(1);
  expect(await runningNow()).toEqual({ [opened.id]: false, [closed.id]: false });
});

/** Boot with the panel watching sessions and its first run ended, the clock in the check's hands. */
async function bootWatching(app: App, page: Page): Promise<void> {
  await page.clock.install();
  await bootList(app, page, LIST, { entry: { options: { watch: 'sessions' } }, more: { ...more, pluginLinks: [] } });
}

test('watching sessions, a change runs the panel again once nothing more has changed for 2 seconds, with the new snapshot', async ({ app, page }) => {
  await bootWatching(app, page);
  await app.emit('onSessionStatus', asked.id, 'ready', '', 'Stop');
  await page.clock.fastForward(1_500);
  await app.emit('onSessionStatus', quiet.id, 'busy', '', 'UserPromptSubmit');
  await page.clock.fastForward(1_500);
  expect(await runs(app, 'changes')).toHaveLength(1);
  await page.clock.fastForward(600);
  await expect.poll(() => runs(app, 'changes')).toHaveLength(2);
  expect((await snapshotOf(app, 1)).sessions.map(({ status }) => status)).toEqual(['busy', 'ready']);
});

test('watching sessions, a change the snapshot does not show runs nothing', async ({ app, page }) => {
  await bootWatching(app, page);
  // A finished session is not in it.
  await app.emit('onSessionStatus', shelved.id, 'ready', '', 'Stop');
  await page.clock.fastForward(5_000);
  expect(await runs(app, 'changes')).toHaveLength(1);
});

test('watching sessions, a change while a run goes runs the panel again 2 seconds after that run ends', async ({ app, page }) => {
  await bootWatching(app, page);
  await app.emit('onSessionStatus', asked.id, 'ready', '', 'Stop');
  await page.clock.fastForward(2_100);
  await expect.poll(() => runs(app, 'changes')).toHaveLength(2);

  await app.emit('onSessionStatus', asked.id, 'waiting', '', 'Notification');
  await page.clock.fastForward(5_000);
  expect(await runs(app, 'changes')).toHaveLength(2);
  await print(app, 1, LIST);
  await page.clock.fastForward(2_100);
  await expect.poll(() => runs(app, 'changes')).toHaveLength(3);
  expect((await snapshotOf(app, 2)).sessions[1].status).toBe('waiting');
});

test('a panel not watching sessions is given them, and a change does not run it', async ({ app, page }) => {
  await page.clock.install();
  await bootList(app, page, LIST, { more: { ...more, pluginLinks: [] } });
  expect((await snapshotOf(app, 0)).sessions).toHaveLength(2);
  await app.emit('onSessionStatus', asked.id, 'ready', '', 'Stop');
  await page.clock.fastForward(5_000);
  expect(await runs(app, 'changes')).toHaveLength(1);
});
