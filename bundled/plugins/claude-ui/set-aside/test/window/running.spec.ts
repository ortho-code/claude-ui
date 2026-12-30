import type { Locator, Page } from '@playwright/test';
import type { PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';
import { expect, goLive, session, tab, test, toastButton, type ExperimentalApp, type ExperimentalBoot } from '@ortho-code/claude-ui-plugin-kit/window/experimental';
import { asideFor, choice, dialog, keeps, menuItem, ok, readSetAside, rowMark, tabLabels, withOptions } from './set-aside';

// What setting a running session aside does to its claude, by the `running` option: stop it and close the tab (the default), stop it and keep the tab, or keep it running.
// Every set aside raises a toast saying until when, whose Undo puts back all it did: the mark, the tabs it closed, and claude where it ran.
const one = session({ id: '00000000-0000-4000-8000-0000000000a1', title: 'First tab' });
const two = session({ id: '00000000-0000-4000-8000-0000000000a2', title: 'Second tab' });
let setAside: PluginRead;
test.beforeAll(async () => {
  setAside = await readSetAside();
});
const fixture = (): ExperimentalBoot => ({ plugins: [setAside], sessions: [one, two], openSessions: [one.id, two.id], history: { [one.id]: [], [two.id]: [] } });
const choosing = (running: string): ExperimentalBoot => ({ ...fixture(), settings: withOptions({ running }) });
// The stand-in numbers the ptys it starts from 1, and the default layout starts no shell, so the first claude is 1.
const FIRST = 1;
const SAID = `Set "${one.title}" aside, whenever`;

const message = (page: Page): Locator => page.locator('#toast-message');
const buttons = (page: Page): Locator => page.locator('#toast .toast-action');
const undo = (page: Page): Locator => toastButton(page, 'Undo');

/** Set a session aside from its row's menu, whenever. */
async function setAsideWhenever(page: Page, title: string): Promise<void> {
  await (await menuItem(page, title, 'Set aside…')).click();
  await choice(page, /^Whenever$/).click();
  await ok(page).click();
  await expect(dialog(page)).toBeHidden();
}

const live = (page: Page, app: ExperimentalApp): Promise<void> => goLive(page, app, tabLabels(page).filter({ hasText: one.title }), FIRST);

/** Whether the plugin's last word on `id` took its mark off. */
const clearedLast = async (app: ExperimentalApp, id: string): Promise<boolean> => (await keeps(app)).filter(([kept]) => kept === id).at(-1)?.[1] === null;

test('by default a running session set aside has its claude asked to leave and its tab closed once it has gone, with a toast whose only button is Undo', async ({ app, page }) => {
  await app.boot(fixture());
  await live(page, app);
  await setAsideWhenever(page, one.title);
  expect(await app.calls('closeTerminal')).toHaveLength(1);
  await expect(tab(page, one.title)).toHaveCount(1);

  expect(await app.emit('onTerminalExit', FIRST, 0)).toBe(1);
  await expect(tab(page, one.title)).toHaveCount(0);
  await expect(message(page)).toHaveText(SAID);
  await expect(buttons(page)).toHaveText(['Undo']);
});

test("the default's Undo takes the mark off, puts the tab back where it stood and starts claude again", async ({ app, page }) => {
  await app.boot(fixture());
  await live(page, app);
  await setAsideWhenever(page, one.title);
  expect(await app.emit('onTerminalExit', FIRST, 0)).toBe(1);
  await undo(page).click();
  await expect(tabLabels(page)).toHaveText([one.title, two.title]);
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(2);
  await expect.poll(() => clearedLast(app, one.id)).toBe(true);
  await expect(rowMark(page, one.title)).toBeHidden();
  await expect(tab(page, one.title)).toHaveClass(/\bactive\b/);
});

test('an Undo pressed while claude is still leaving keeps the tab and starts claude again once it has gone, with no close of its own', async ({ app, page }) => {
  await app.boot(fixture());
  await live(page, app);
  await setAsideWhenever(page, one.title);
  await expect(message(page)).toHaveText(SAID);
  await undo(page).click();
  expect(await app.emit('onTerminalExit', FIRST, 0)).toBe(1);
  await expect(tab(page, one.title)).toHaveCount(1);
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(2);
  await expect(message(page)).toBeHidden();
});

test('with "stop" the tab stays, cold, once claude has gone, and Undo takes the mark off and starts claude again in it', async ({ app, page }) => {
  await app.boot(choosing('stop'));
  await live(page, app);
  await setAsideWhenever(page, one.title);
  expect(await app.emit('onTerminalExit', FIRST, 0)).toBe(1);
  await expect(tab(page, one.title)).toHaveClass(/\bcold\b/);
  await expect(message(page)).toHaveText(SAID);
  await expect(buttons(page)).toHaveText(['Undo']);

  await undo(page).click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(2);
  await expect.poll(() => clearedLast(app, one.id)).toBe(true);
  await expect(tab(page, one.title)).toHaveClass(/\bactive\b/);
});

test('with "keep" claude goes on running, the toast comes at once, and Undo takes the mark off', async ({ app, page }) => {
  await app.boot(choosing('keep'));
  await live(page, app);
  await setAsideWhenever(page, one.title);
  await expect(message(page)).toHaveText(SAID);
  expect(await app.calls('closeTerminal')).toEqual([]);
  await undo(page).click();
  await expect.poll(() => clearedLast(app, one.id)).toBe(true);
  expect(await app.calls('startTerminal')).toHaveLength(1);
});

/** The tab token of the first claude the stand-in started. */
const firstToken = async (app: ExperimentalApp): Promise<string> => {
  const [[, launch]] = (await app.calls('startTerminal')) as [string, { tabToken?: string }][];
  return launch.tabToken!;
};

// A prompt there takes the mark off and calls the leave off, so the set aside has nothing more to say.
test('a set aside called off by a prompt leaves a later stop of that tab its own, with no set-aside toast', async ({ app, page }) => {
  await app.boot(choosing('stop'));
  await live(page, app);
  const token = await firstToken(app);
  await setAsideWhenever(page, one.title);
  await app.emit('onSessionStatus', one.id, 'busy', token, 'UserPromptSubmit');
  await expect(rowMark(page, one.title)).toBeHidden();
  await page.locator('#toast-close').click();
  await expect(message(page)).toBeHidden();
  await (await menuItem(page, one.title, 'Stop session')).click();
  expect(await app.emit('onTerminalExit', FIRST, 0)).toBe(1);
  await expect(tab(page, one.title)).toHaveClass(/\bcold\b/);
  await expect(message(page)).toBeHidden();
});

test("an Undo pressed after a prompt called the set aside's leave off does not start claude again after a later stop", async ({ app, page }) => {
  await app.boot(choosing('stop'));
  await live(page, app);
  const token = await firstToken(app);
  await setAsideWhenever(page, one.title);
  await app.emit('onSessionStatus', one.id, 'busy', token, 'UserPromptSubmit');
  await undo(page).click();
  await (await menuItem(page, one.title, 'Stop session')).click();
  expect(await app.emit('onTerminalExit', FIRST, 0)).toBe(1);
  await expect(tab(page, one.title)).toHaveClass(/\bcold\b/);
  expect(await app.calls('startTerminal')).toHaveLength(1);
});

test("a Close tab pressed while a set aside's claude is leaving takes the exit over, with the close's own toast", async ({ app, page }) => {
  await app.boot(choosing('stop'));
  await live(page, app);
  await setAsideWhenever(page, one.title);
  await (await menuItem(page, one.title, 'Close tab')).click();
  expect(await app.emit('onTerminalExit', FIRST, 0)).toBe(1);
  await expect(tab(page, one.title)).toHaveCount(0);
  await expect(message(page)).toHaveText(`Closed "${one.title}"`);
});

test('a session whose tab is cold keeps its tab when set aside, whatever the option, and still gets the toast', async ({ app, page }) => {
  await app.boot(fixture());
  await setAsideWhenever(page, one.title);
  await expect(tab(page, one.title)).toHaveCount(1);
  await expect(message(page)).toHaveText(SAID);
  expect(await app.calls('closeTerminal')).toEqual([]);
});

test('closing the tab of a session set aside offers Clear set aside after Undo, Finished and Set aside…', async ({ app, page }) => {
  await app.boot({ ...fixture(), ...asideFor({ [one.id]: { due: null, at: 1 } }) });
  await (await menuItem(page, one.title, 'Close tab')).click();
  await expect(message(page)).toHaveText(`Closed "${one.title}"`);
  await expect(buttons(page)).toHaveText(['Undo', 'Finished', 'Set aside…', 'Clear set aside']);
  await toastButton(page, 'Clear set aside').click();
  expect(await keeps(app)).toEqual([[one.id, null]]);
  await expect(rowMark(page, one.title)).toBeHidden();
});

test("closing the tab of a session not set aside offers Set aside… alone of the plugin's, and its Cancel brings the close's toast back", async ({ app, page }) => {
  await app.boot(fixture());
  await (await menuItem(page, one.title, 'Close tab')).click();
  await expect(buttons(page)).toHaveText(['Undo', 'Finished', 'Set aside…']);
  await toastButton(page, 'Set aside…').click();
  await expect(dialog(page)).toBeVisible();
  await page.locator('#set-aside-cancel').click();
  await expect(dialog(page)).toBeHidden();
  await expect(message(page)).toHaveText(`Closed "${one.title}"`);
  await expect(buttons(page)).toHaveText(['Undo', 'Finished', 'Set aside…']);
  expect(await keeps(app)).toEqual([]);
});

test("Set aside… from a close's toast sets it aside, and its Undo puts the closed tab back with the mark off", async ({ app, page }) => {
  await app.boot(fixture());
  await (await menuItem(page, one.title, 'Close tab')).click();
  await expect(tab(page, one.title)).toHaveCount(0);
  await toastButton(page, 'Set aside…').click();
  await choice(page, /^Whenever$/).click();
  await ok(page).click();
  await expect(message(page)).toHaveText(SAID);
  await expect(rowMark(page, one.title)).toBeVisible();
  await undo(page).click();
  await expect(tab(page, one.title)).toHaveCount(1);
  await expect(rowMark(page, one.title)).toBeHidden();
});
