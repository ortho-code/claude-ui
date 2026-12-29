import type { Page } from '@playwright/test';
import { TICKET, TICKETS, ticketsReport } from '../../tickets';
import { PROJECT, session } from '../support/fixture';
import { type App, expect, test } from '../support/harness';
import { projectHeading, row, tabLabel, tabLabels, toastButton } from '../support/window';
import { BOARD, boardLoaded, type BoardWindow } from './board';
import { onStandIns } from './stand-ins';

// What a board of sessions does through the window API alone (`acme/board`): it reads every session, why each needs you and its links, opens, starts, forks and finishes one with the app's own dialogs, gives its rows their menu, and selects a project (docs/plugins.md § The sessions).

const OTHER = '/home/acme/other';
const one = session({ id: '00000000-0000-4000-8000-0000000000a1', title: 'First work' });
const two = session({ id: '00000000-0000-4000-8000-0000000000a2', title: 'Second work' });
const done = session({ id: '00000000-0000-4000-8000-0000000000a3', title: 'Finished work' });
const elsewhere = session({ id: '00000000-0000-4000-8000-0000000000a4', title: 'Work elsewhere', cwd: OTHER, repoRoot: OTHER });
const sessions = [one, two, done, elsewhere];
const DONE = `${TICKETS}/ticket.done` as const;
const reason = { type: DONE, at: 1_000, link: { kind: TICKET, key: 'T-1' } };
const fixture = { sessions, finished: { [done.id]: 1 }, history: Object.fromEntries(sessions.map(({ id }) => [id, []])), pluginWindows: [BOARD] };

type Started = [cwd: string, opts: { sessionId?: string; resumeSessionId?: string; name?: string; prompt?: string; worktree?: string }];
const starts = async (app: App): Promise<Started[]> => (await app.calls('startTerminal')) as Started[];

/** Each start's session, the one resumed or the new one, with its first prompt. */
const prompted = async (app: App): Promise<unknown[]> => (await starts(app)).map(([, { sessionId, resumeSessionId, prompt }]) => [resumeSessionId ?? sessionId, prompt]);

async function boot(app: App, page: Page, more: Parameters<App['boot']>[0] = {}): Promise<void> {
  await app.boot({ ...fixture, ...more });
  await boardLoaded(page);
}

test('every session is read, a finished one included, each once', async ({ app, page }) => {
  // Two is held too, by its tab, and is still there once.
  await boot(app, page, { openSessions: [two.id] });
  const all = (): Promise<[string, string, boolean][]> => page.evaluate(() => (window as unknown as BoardWindow).acmeBoard!.sessions.all().map(({ id, title, finished }): [string, string, boolean] => [id, title, finished]).sort());
  expect(await all()).toEqual([[one.id, 'First work', false], [two.id, 'Second work', false], [done.id, 'Finished work', true], [elsewhere.id, 'Work elsewhere', false]]);
});

test("why a session needs you is read with each reason's category, none for one that does not, and null for one the app does not have", async ({ app, page }) => {
  await boot(app, page, { needsYou: { [one.id]: [reason] } });
  const why = (id: string): Promise<unknown> => page.evaluate((asked) => (window as unknown as BoardWindow).acmeBoard!.sessions.needsYou(asked), id);
  await expect.poll(() => why(one.id)).toEqual({ reasons: [{ ...reason, category: 'finish-up' }], muted: false });
  expect(await why(two.id)).toEqual({ reasons: [], muted: false });
  expect(await why('no-such-session')).toBeNull();
});

test("a reason a plugin's hold holds back is read all the same, and said to be muted", async ({ app, page }) => {
  await boot(app, page, { needsYou: { [one.id]: [reason], [two.id]: [reason] }, pluginHolds: [{ plugin: 'acme/later', from: '/holds' }], sessionData: { 'acme/later': { [one.id]: { holds: 2_000 } } } });
  const muted = (): Promise<unknown> => page.evaluate((ids) => ids.map((id) => (window as unknown as BoardWindow).acmeBoard!.sessions.needsYou(id)).map((why) => [why?.reasons.length, why?.muted]), [one.id, two.id]);
  await expect.poll(muted).toEqual([[1, true], [1, false]]);
});

test("a session's links are read with what their plugin told of them, and a change of them is heard", async ({ app, page }) => {
  const told = (state: string): ReturnType<typeof ticketsReport>[] => [ticketsReport({ [one.id]: [{ n: 1, role: 'owner', settled: false, state: [state] }] })];
  await boot(app, page, { pluginLinks: told('open') });
  const states = (id: string): Promise<unknown> => page.evaluate((asked) => (window as unknown as BoardWindow).acmeBoard!.sessions.links(asked).map(({ kind, label, facts }) => [kind, label, facts.state]), id);
  await expect.poll(() => states(one.id)).toEqual([[TICKET, 'T-1', ['open']]]);
  expect(await states(two.id)).toEqual([]);
  const heard = (): Promise<number> => page.evaluate(() => (window as unknown as BoardWindow).acmeLinksHeard ?? 0);
  const before = await heard();
  await app.emit('onPluginLinks', told('done'));
  await expect.poll(() => states(one.id)).toEqual([[TICKET, 'T-1', ['done']]]);
  await expect.poll(heard).toBeGreaterThan(before);
});

test("a finish takes the sessions not finished yet, with the app's toast and its Undo, and answers whether it went ahead", async ({ app, page }) => {
  await boot(app, page);
  const finish = (...ids: string[]): Promise<boolean> => page.evaluate((asked) => (window as unknown as BoardWindow).acmeBoard!.sessions.finish(asked), ids);
  const finished = (id: string): Promise<boolean | undefined> => page.evaluate((asked) => (window as unknown as BoardWindow).acmeBoard!.sessions.byId(asked)?.finished, id);
  expect(await finish(done.id, 'no-such-session')).toBe(false);
  await expect(page.locator('#toast')).toBeHidden();
  expect(await finish(one.id, done.id)).toBe(true);
  expect(await finished(one.id)).toBe(true);
  await toastButton(page, 'Undo').click();
  await expect.poll(() => finished(one.id)).toBe(false);
  expect(await finished(done.id)).toBe(true);
});

test('a session is opened with a first prompt where it is not running, held cold or not, and one that runs is shown and given none', async ({ app, page }) => {
  await boot(app, page, { openSessions: [two.id] });
  const open = (id: string, prompt: string): Promise<void> => page.evaluate(([asked, said]) => (window as unknown as BoardWindow).acmeBoard!.sessions.open(asked, { prompt: said }), [id, prompt]);
  await open(one.id, 'Fix the login');
  await expect.poll(() => prompted(app)).toEqual([[one.id, 'Fix the login']]);
  await open(two.id, 'Next step');
  await expect.poll(() => prompted(app)).toEqual([[one.id, 'Fix the login'], [two.id, 'Next step']]);
  await expect(tabLabel(page, 'Second work')).toBeVisible();
  await open(one.id, 'Once more');
  await expect.poll(() => page.evaluate(() => (window as unknown as BoardWindow).acmeBoard!.sessions.shown()?.id)).toBe(one.id);
  expect(await starts(app)).toHaveLength(2);
});

test('a session is started with a name, a first prompt and a group of the grouping drawn', async ({ app, page }) => {
  await boot(app, page, onStandIns({ shelves: [{ id: 'g1', name: 'Reviews', project: PROJECT }] }, { pluginWindows: [BOARD] }));
  const id = await page.evaluate((cwd) => (window as unknown as BoardWindow).acmeBoard!.sessions.start(cwd, { name: 'Ticket 7', prompt: 'Start on T-7', group: 'g1' }), PROJECT);
  expect((await starts(app)).map(([cwd, { sessionId, name, prompt }]) => [cwd, sessionId, name, prompt])).toEqual([[PROJECT, id, 'Ticket 7', 'Start on T-7']]);
  await expect.poll(() => page.evaluate((started) => (window as unknown as BoardWindow).acmeBoard!.structure.groupOf(started), id)).toBe('g1');
});

test('a start brings the terminal area into view, where its tab is', async ({ app, page }) => {
  await boot(app, page);
  await page.locator('#sidebar .header-actions').getByRole('button', { name: 'Full screen' }).click();
  await expect(page.locator('#terminal-pane')).toBeHidden();
  await page.evaluate((cwd) => (window as unknown as BoardWindow).acmeBoard!.sessions.start(cwd), PROJECT);
  await expect(page.locator('#terminal-pane')).toBeVisible();
});

test("a fork and a start in a worktree ask for a name in the app's own dialog, and a cancelled one starts nothing", async ({ app, page }) => {
  await boot(app, page);
  const fork = (): Promise<void> => page.evaluate((id) => void (window as unknown as BoardWindow).acmeBoard!.sessions.fork(id), one.id);
  await fork();
  await page.locator('#rename-cancel').click();
  expect(await starts(app)).toEqual([]);
  await fork();
  await page.locator('#rename-ok').click();
  await expect.poll(() => starts(app)).toHaveLength(1);
  await page.evaluate((project) => void (window as unknown as BoardWindow).acmeBoard!.sessions.startInWorktree(project), PROJECT);
  await page.locator('#rename-input').fill('Try it');
  await page.locator('#rename-ok').click();
  await expect.poll(async () => (await starts(app))[1]?.[1].worktree).toBe('Try-it');
  await expect(tabLabels(page)).toHaveCount(2);
});

test('a fork of a session whose folder is gone and a start in a worktree outside a repository say why and ask nothing', async ({ app, page }) => {
  const GONE = '/home/acme/gone';
  const lost = session({ id: '00000000-0000-4000-8000-0000000000a5', title: 'Lost work', cwd: GONE, repoRoot: GONE, cwdExists: false, repoRootExists: false });
  const plain = session({ id: '00000000-0000-4000-8000-0000000000a6', title: 'Plain folder', cwd: '/home/acme/plain', repoRoot: '/home/acme/plain', isRepo: false });
  await boot(app, page, { sessions: [lost, plain] });
  await page.evaluate((id) => (window as unknown as BoardWindow).acmeBoard!.sessions.fork(id), lost.id);
  await expect(page.locator('#toast')).toContainText(GONE);
  await page.evaluate((project) => (window as unknown as BoardWindow).acmeBoard!.sessions.startInWorktree(project), plain.repoRoot);
  await expect(page.locator('#toast')).toContainText('"plain" is not a git repository.');
  await expect(page.locator('#rename-ok')).toBeHidden();
  expect(await starts(app)).toEqual([]);
});

test("a session's menu for a panel's row holds the plugin's own items under its header, above the app's", async ({ app, page }) => {
  await boot(app, page);
  await page.evaluate((id) => {
    const { sessions: read, look } = (window as unknown as BoardWindow).acmeBoard!;
    const items = read.menuItems(id, 'panel', [{ label: 'Move to column', onSelect: () => ((window as unknown as BoardWindow).acmePressed = id) }]);
    look.openMenu(document.querySelector<HTMLElement>('#switcher-current')!, items ?? []);
  }, one.id);
  const items = page.locator('.kebab-menu button.menu-row');
  await expect(items.first()).toHaveText('Move to column');
  await expect(items.filter({ hasText: /^Finished$/ })).toHaveCount(1);
  await items.first().click();
  expect(await page.evaluate(() => (window as unknown as BoardWindow).acmePressed)).toBe(one.id);
});

test("a project's rows in no group are brought into view, unfolded and flashed, as the group null", async ({ app, page }) => {
  // In All, where a project's heading folds it.
  await boot(app, page, { activeProject: null });
  await projectHeading(page, 'demo').click();
  await expect(row(page, one.title)).toBeHidden();
  await page.evaluate((project) => (window as unknown as BoardWindow).acmeBoard!.structure.revealGroup(project, null), PROJECT);
  await expect(row(page, one.title)).toBeVisible();
  await expect(page.locator('.session.flash')).toHaveCount(1);
});

test("a line the plugin logs reaches the app's log with its name, and a level the log does not have is refused", async ({ app, page }) => {
  await boot(app, page);
  await page.evaluate(() => (window as unknown as BoardWindow).acmeBoard!.log('warn', 'the tracker is offline'));
  expect(await app.calls('log')).toContainEqual(['warn', 'plugin', 'acme/board: the tracker is offline']);
  const refused = page.evaluate(() => (window as unknown as BoardWindow).acmeBoard!.log('debug' as never, 'x'));
  await expect(refused).rejects.toThrow('debug is not a level of the log');
});

test('a project is selected as the switcher does, All for null, and one the app does not list is refused', async ({ app, page }) => {
  await boot(app, page);
  const select = (root: string | null): Promise<string | null> => page.evaluate((asked) => {
    const { projects } = (window as unknown as BoardWindow).acmeBoard!;
    projects.select(asked);
    return projects.shown();
  }, root);
  expect(await select(OTHER)).toBe(OTHER);
  await expect(row(page, 'Work elsewhere')).toBeVisible();
  await expect(row(page, 'First work')).toHaveCount(0);
  await expect(select('/home/acme/nowhere')).rejects.toThrow('acme/board selects the project "/home/acme/nowhere", which the app does not list.');
  expect(await select(null)).toBeNull();
  await expect(row(page, 'First work')).toBeVisible();
});
