import type { Page } from '@playwright/test';
import type { PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';
import { expect, goLive, lookOf, row, session, settingsFileWith, tab, test, toastButton, token, type ExperimentalApp, type ExperimentalBoot } from '@ortho-code/claude-ui-plugin-kit/window/experimental';
import { asideFor, barSetAside, choice, choices, dialog, keeps, marks, menuItem, momentInPage, ok, openSetAside, partsNow, readSetAside, REMINDER, rowMark, SET_ASIDE, setAsideBy, switcherRollUp, tabLabels, tickBoth, withOptions } from './set-aside';

// A session set aside carries a bookmark on its row and its tab, until a prompt there, Clear set aside, a finish or its day coming takes it off.
// Its day coming makes it need you; a needs-you mark it came after is muted until then, and one that comes after it is not.
// Set aside… asks when to come back and, while the notes plugin is in force, where it stands, which is the session's note, in one dialog; the line is checked with that plugin in note.spec.ts.
const one = session({ id: '00000000-0000-4000-8000-0000000000f1', title: 'Set aside' });
const two = session({ id: '00000000-0000-4000-8000-0000000000f2', title: 'Other session' });
// Thursday 29 October 2026, mid-afternoon, in the window's own time zone.
const THURSDAY = new Date(2026, 9, 29, 15, 30);

let setAside: PluginRead;
test.beforeAll(async () => {
  setAside = await readSetAside();
});

const fixture = (): ExperimentalBoot => ({ plugins: [setAside], sessions: [one, two], openSessions: [one.id, two.id], history: { [one.id]: [], [two.id]: [] } });

/** The moments the plugin set sessions aside until, each with the sessions it set aside, in turn. */
const dues = async (app: ExperimentalApp): Promise<[string, number | null][]> => (await keeps(app)).flatMap(([id, part]) => (part === null ? [] : [[id, (part as { due: number | null }).due] as [string, number | null]]));

const nudge = (page: Page, title = one.title): ReturnType<typeof row> => row(page, title).locator('.nudge');

test('Set aside… marks the session on its row and its tab, and Clear set aside takes it off, with the tab left as it was', async ({ app, page }) => {
  await app.boot({ ...fixture(), settings: settingsFileWith('settings.json', { unavailableItems: 'dim' }) });
  await setAsideBy(page, one.title, /^Whenever$/);
  for (const mark of marks(page, one.title)) {
    await expect(mark).toBeVisible();
    await expect(mark).toHaveAttribute('data-tooltip', 'Set aside, whenever');
  }
  expect(await dues(app)).toEqual([[one.id, null]]);
  expect(await app.calls('startTerminal')).toEqual([]);
  await expect(tab(page, one.title)).toHaveCount(1);
  // Every set aside says so in a toast with its Undo, the menu's too.
  await expect(page.locator('#toast-message')).toHaveText(`Set "${one.title}" aside, whenever`);

  await (await menuItem(page, one.title, 'Clear set aside')).click();
  for (const mark of marks(page, one.title)) await expect(mark).toBeHidden();
  expect((await keeps(app)).at(-1)).toEqual([one.id, null]);
  await expect(await menuItem(page, two.title, 'Clear set aside')).toHaveAttribute('data-tooltip', 'Not set aside');
});

test("the dialog's days: tomorrow and in a week, the same weekday, named and marked at the options' time of day, and the header saying until when", async ({ app, page }) => {
  await page.clock.setFixedTime(THURSDAY);
  await app.boot(fixture());
  await openSetAside(page, one.title);
  await expect(page.locator('#set-aside-title')).toHaveText(`Set aside: ${one.title}`);
  await expect(choices(page)).toHaveText(['Tomorrow (vr 30 okt, 09:00)', 'In 1 week (do 5 nov, 09:00)', 'Pick a date…', 'Whenever']);
  await choice(page, /^In 1 week/).click();
  await expect(choice(page, /^In 1 week/)).toHaveAttribute('aria-pressed', 'true');
  await ok(page).click();
  expect(await dues(app)).toEqual([[one.id, await momentInPage(page, 2026, 10, 5, 9, 0)]]);
  for (const mark of marks(page, one.title)) await expect(mark).toHaveAttribute('data-tooltip', 'Set aside until do 5 nov, 09:00');

  await row(page, one.title).locator('.session-kebab').click();
  await expect(page.locator('.kebab-menu .menu-header .menu-header-line', { hasText: /^Set aside until do 5 nov, 09:00$/ })).toHaveCount(1);
});

test("the dialog's days and the mark say their moment in the language of the settings", async ({ app, page }) => {
  await page.clock.setFixedTime(THURSDAY);
  await app.boot({ ...fixture(), settings: settingsFileWith('settings.json', { locale: 'en-US' }) });
  await openSetAside(page, one.title);
  await expect(choices(page)).toHaveText(['Tomorrow (Fri, Oct 30, 9:00 AM)', 'In 1 week (Thu, Nov 5, 9:00 AM)', 'Pick a date…', 'Whenever']);
  await choice(page, /^In 1 week/).click();
  await ok(page).click();
  for (const mark of marks(page, one.title)) await expect(mark).toHaveAttribute('data-tooltip', 'Set aside until Thu, Nov 5, 9:00 AM');
});

test('on a Sunday, in a week is the next Sunday, not the same day as tomorrow', async ({ app, page }) => {
  await page.clock.setFixedTime(new Date(2026, 10, 1, 10, 0));
  await app.boot(fixture());
  await openSetAside(page, one.title);
  await expect(choices(page)).toHaveText(['Tomorrow (ma 2 nov, 09:00)', 'In 1 week (zo 8 nov, 09:00)', 'Pick a date…', 'Whenever']);
});

test("the options' own choices come in the order they would come, Pick a date… before Whenever, and one in hours counts from the press of Set aside", async ({ app, page }) => {
  await page.clock.install({ time: THURSDAY });
  await app.boot({ ...fixture(), settings: withOptions({ choices: ['whenever', 'next monday', 'in 2h', 'in 1d', 'tomorrow 08:00'] }) });
  await openSetAside(page, one.title);
  // In 1 day and tomorrow at 08:00 fall on the same day at different times, so both stay.
  await expect(choices(page)).toHaveText(['In 2 hours (do 29 okt, 17:30)', 'Tomorrow (vr 30 okt, 08:00)', 'In 1 day (vr 30 okt, 09:00)', 'Next Monday (ma 2 nov, 09:00)', 'Pick a date…', 'Whenever']);
  await choice(page, /^In 2 hours/).click();
  await page.clock.runFor(5 * 60_000);
  await ok(page).click();
  // The installed clock runs on between steps, so two hours from the press is a moment in the second after 17:35, never 17:30 as the label said.
  const [[id, due]] = await dues(app);
  const from = await momentInPage(page, 2026, 9, 29, 17, 35);
  expect(id).toBe(one.id);
  expect(due).toBeGreaterThanOrEqual(from);
  expect(due).toBeLessThan(from + 60_000);
});

test('without whenever among the choices, Pick a date… comes last, and two choices for one moment show once', async ({ app, page }) => {
  await page.clock.setFixedTime(THURSDAY);
  await app.boot({ ...fixture(), settings: withOptions({ choices: ['in 1d', 'tomorrow'] }) });
  await openSetAside(page, one.title);
  await expect(choices(page)).toHaveText(['In 1 day (vr 30 okt, 09:00)', 'Pick a date…']);
});

test("Set aside waits for a choice, and Pick a date… opens a day no earlier than tomorrow and a time starting at the options' inside the dialog, and marks the session until that moment", async ({ app, page }) => {
  await page.clock.setFixedTime(THURSDAY);
  await app.boot(fixture());
  await openSetAside(page, one.title);
  await expect(ok(page)).toBeDisabled();
  await expect(page.locator('#set-aside-pick')).toBeHidden();
  await choice(page, /^Pick a date…$/).click();
  await expect(page.locator('#set-aside-pick')).toBeVisible();
  await expect(ok(page)).toBeDisabled();
  await expect(page.locator('#set-aside-time')).toHaveValue('09:00');
  await expect(page.locator('#set-aside-calendar .air-datepicker-cell.-day-[data-date="29"][data-month="9"]')).toHaveClass(/-disabled-/);
  await page.locator('#set-aside-calendar .air-datepicker-cell.-day-[data-date="31"][data-month="9"]').click();
  await page.locator('#set-aside-time').fill('');
  await expect(ok(page)).toBeDisabled();
  await page.locator('#set-aside-time').fill('14:15');
  await ok(page).click();
  await expect(dialog(page)).toBeHidden();
  expect(await dues(app)).toEqual([[one.id, await momentInPage(page, 2026, 9, 31, 14, 15)]]);
  await expect(rowMark(page, one.title)).toHaveAttribute('data-tooltip', 'Set aside until za 31 okt, 14:15');
});

test('without the notes plugin in force the dialog holds no line of where it stands, and Cancel and Esc set nothing aside', async ({ app, page }) => {
  await app.boot(fixture());
  await openSetAside(page, one.title);
  await expect(page.locator('#set-aside-note')).toBeHidden();
  await expect(page.locator('#set-aside-where')).toBeHidden();
  await expect(page.locator('#set-aside-notes-stay')).toBeHidden();
  await choice(page, /^Whenever$/).click();
  await page.locator('#set-aside-cancel').click();
  await expect(dialog(page)).toBeHidden();
  await openSetAside(page, one.title);
  await choice(page, /^Whenever$/).click();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  expect(await keeps(app)).toEqual([]);
});

test('one already set aside says until when under the title, chooses nothing, and Set aside replaces its mark', async ({ app, page }) => {
  await page.clock.setFixedTime(THURSDAY);
  await app.boot({ ...fixture(), ...asideFor({ [one.id]: { due: new Date(2026, 10, 5, 9, 0).getTime(), at: 1 } }) });
  await openSetAside(page, one.title);
  await expect(page.locator('#set-aside-now')).toHaveText('Now set aside until do 5 nov, 09:00.');
  await expect(page.locator('#set-aside-choices button[aria-pressed="true"]')).toHaveCount(0);
  await expect(ok(page)).toBeDisabled();
  await choice(page, /^Whenever$/).click();
  await ok(page).click();
  await expect(rowMark(page, one.title)).toHaveAttribute('data-tooltip', 'Set aside, whenever');

  await openSetAside(page, two.title);
  await expect(page.locator('#set-aside-now')).toBeHidden();
});

// The reminder an earlier mark left is that mark's, so a new mark settles it and brings its own.
const OLD_REMINDER = { type: REMINDER, at: new Date(2026, 9, 28, 9, 0).getTime() };

test("setting aside again settles the reminder the earlier mark left, and the new moment's reminder names the new day", async ({ app, page }) => {
  await page.clock.install({ time: THURSDAY });
  await app.boot({ ...fixture(), needsYou: { [one.id]: [OLD_REMINDER] } });
  await expect(nudge(page)).toHaveAttribute('data-tooltip', 'Needs you — A set-aside date came, wo 28 okt, 09:00');
  await setAsideBy(page, one.title, /^Tomorrow/);
  await expect.poll(() => page.evaluate(() => window.__claudeUiFixture.needsYou)).toEqual({});
  await expect.poll(() => page.evaluate(() => window.__claudeUiFixture.needsYouHistory)).toEqual({ [one.id]: [{ ...OLD_REMINDER, settled: expect.any(Number), by: SET_ASIDE }] });
  await expect(nudge(page)).not.toHaveClass(/\bneeds\b/);

  await page.clock.fastForward('18:00:00');
  await expect(nudge(page)).toHaveAttribute('data-tooltip', 'Needs you — A set-aside date came, vr 30 okt, 09:00');
});

test('setting aside again leaves every reason but the reminder standing', async ({ app, page }) => {
  const wasRunning = { type: 'app.was-running' as const, at: 5, how: 'quit' as const };
  await app.boot({ ...fixture(), needsYou: { [one.id]: [OLD_REMINDER, wasRunning] } });
  await setAsideBy(page, one.title, /^Whenever$/);
  await expect.poll(() => page.evaluate(() => window.__claudeUiFixture.needsYou)).toEqual({ [one.id]: [wasRunning] });
});

test("Undo of setting aside again gives the earlier mark's reminder back, and takes it off the history", async ({ app, page }) => {
  await app.boot({ ...fixture(), needsYou: { [one.id]: [OLD_REMINDER] } });
  await setAsideBy(page, one.title, /^Whenever$/);
  await expect.poll(() => page.evaluate(() => window.__claudeUiFixture.needsYou)).toEqual({});
  await toastButton(page, 'Undo').click();
  await expect.poll(() => page.evaluate(() => window.__claudeUiFixture.needsYou)).toEqual({ [one.id]: [OLD_REMINDER] });
  await expect.poll(() => page.evaluate(() => window.__claudeUiFixture.needsYouHistory)).toEqual({});
  await expect.poll(() => partsNow(page)).toEqual({});
  await expect(nudge(page)).toHaveAttribute('data-tooltip', 'Needs you — A set-aside date came, wo 28 okt, 09:00');
});

test("Set aside…'s title, naming the session, breaks a long word to fit", async ({ app, page }) => {
  const long = session({ id: '00000000-0000-4000-8000-0000000000f3', title: 'x'.repeat(200) });
  await app.boot({ plugins: [setAside], sessions: [long], openSessions: [], history: { [long.id]: [] } });
  await openSetAside(page, long.title);
  const title = page.locator('#set-aside-title');
  await expect(title).toHaveText(`Set aside: ${long.title}`);
  expect(await title.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

// The filter's calendar and this one are one, the look kit's date picker.
test("Pick a date…'s calendar is the filter's: the app's palette, weeks from the language's first day, and the time set apart under it", async ({ app, page }) => {
  await page.clock.setFixedTime(THURSDAY);
  await app.boot({ ...fixture(), settings: settingsFileWith('settings.json', { locale: 'en-GB' }) });
  await openSetAside(page, one.title);
  await choice(page, /^Pick a date…$/).click();
  const cal = page.locator('#set-aside-calendar .air-datepicker');
  expect((await lookOf(cal)).background).toBe('rgba(0, 0, 0, 0)');
  expect((await lookOf(page.locator('#set-aside-calendar .air-datepicker-cell.-day-[data-date="31"][data-month="9"]'))).color).toBe(await token(page, '--text'));
  await expect(page.locator('#set-aside-calendar .air-datepicker-body--day-name').first()).toHaveText(/^mo$/i);
  const calendarBottom = (await cal.boundingBox())!;
  const time = (await page.locator('#set-aside-time').boundingBox())!;
  expect(time.y - (calendarBottom.y + calendarBottom.height)).toBeGreaterThanOrEqual(8);
});

// A pick of a moment, as the filter's date presets are, so it wears their pill, and the one chosen their look of a filter that is on.
test("the choices wear the date presets' pill, the one chosen filled as a preset that is on", async ({ app, page }) => {
  await app.boot(fixture());
  // The filter's date presets join the page when the filters first open, and stay in it once shut, so their computed pill is there to hold these to.
  await page.locator('#filter-toggle').click();
  await page.keyboard.press('Escape');
  await openSetAside(page, one.title);
  await choice(page, /^Whenever$/).click();
  const chosen = await lookOf(choice(page, /^Whenever$/));
  const other = await lookOf(choice(page, /^Tomorrow/));
  expect(chosen.background).toBe(await token(page, '--active'));
  expect(other.background).not.toBe(chosen.background);
  const pill = (el: Element): string[] => ((style) => [style.borderRadius, style.paddingTop, style.paddingLeft, style.fontSize])(getComputedStyle(el));
  expect(await choice(page, /^Tomorrow/).evaluate(pill)).toEqual(await page.locator('#date-presets button').first().evaluate(pill));
});

test("a prompt there takes it off, a scheduled task's turn and its tab's close do not", async ({ app, page }) => {
  const tick = { prompt: 'Reply with the single word tick.', recurring: true, cron: 'Every minute' };
  await app.boot({ ...fixture(), ...asideFor({ [one.id]: { due: null, at: 1 } }), scheduledWhenStopped: { [one.id]: [tick] } });
  await app.emit('onSessionStatus', one.id, 'busy', '', 'UserPromptSubmit', undefined, tick.prompt);
  await expect(rowMark(page, one.title)).toBeVisible();
  await (await menuItem(page, one.title, 'Close tab')).click();
  await expect(tab(page, one.title)).toHaveCount(0);
  await expect(rowMark(page, one.title)).toBeVisible();
  expect(await keeps(app)).toEqual([]);

  await app.emit('onSessionStatus', one.id, 'busy', '', 'UserPromptSubmit', undefined, 'what next?');
  await expect(rowMark(page, one.title)).toBeHidden();
  expect(await keeps(app)).toEqual([[one.id, null]]);
  expect(await app.calls('recordDecided')).toContainEqual([`${SET_ASIDE}/clear`, [one.id], 'prompt']);
});

test('finishing it takes the mark off, and Undo gives it back as it was', async ({ app, page }) => {
  await app.boot({ ...fixture(), ...asideFor({ [one.id]: { due: null, at: 7 } }) });
  await (await menuItem(page, one.title, 'Finished')).click();
  await expect.poll(() => partsNow(page)).toEqual({});
  await toastButton(page, 'Undo').click();
  await expect(tab(page, one.title)).toHaveCount(1);
  for (const mark of marks(page, one.title)) await expect(mark).toBeVisible();
  await expect.poll(() => partsNow(page)).toEqual({ [one.id]: { due: null, at: 7, holds: 7 } });
});

test('a day that came while the app was closed makes the session need you at launch, with the reminder, the bookmark gone', async ({ app, page }) => {
  await page.clock.setFixedTime(THURSDAY);
  const due = new Date(2026, 9, 28, 9, 0).getTime();
  await app.boot({ ...fixture(), ...asideFor({ [one.id]: { due, at: 1 } }) });
  await expect(nudge(page)).toHaveClass(/\bneeds\b/);
  await expect(nudge(page)).toHaveAttribute('data-tooltip', 'Needs you — A set-aside date came, wo 28 okt, 09:00');
  for (const mark of marks(page, one.title)) await expect(mark).toBeHidden();
  await expect.poll(() => partsNow(page)).toEqual({});
});

// The reminder is a type a file of yours can switch off: the day still takes the bookmark off, and nothing needs you for it.
test('with the reminder switched off, a day that came takes the bookmark off and marks nothing', async ({ app, page }) => {
  await page.clock.setFixedTime(THURSDAY);
  const due = new Date(2026, 9, 28, 9, 0).getTime();
  await app.boot({ ...fixture(), ...asideFor({ [one.id]: { due, at: 1 } }), settings: settingsFileWith('settings.json', { needsYou: { [REMINDER]: { enabled: false } } }) });
  await expect.poll(() => partsNow(page)).toEqual({});
  for (const mark of marks(page, one.title)) await expect(mark).toBeHidden();
  await expect(nudge(page)).not.toHaveClass(/\bneeds\b/);
  await expect.poll(() => page.evaluate(() => window.__claudeUiFixture.needsYou)).toEqual({});
});

// Each when it comes, not at an hourly look: the timer is set for the soonest, then for the next.
test('a moment that comes while the app runs shows when it comes, the next one after it in turn', async ({ app, page }) => {
  await page.clock.install({ time: new Date(2026, 9, 30, 8, 0) });
  await app.boot({ ...fixture(), ...asideFor({ [two.id]: { due: new Date(2026, 9, 30, 8, 10).getTime(), at: 1 }, [one.id]: { due: new Date(2026, 9, 30, 8, 40).getTime(), at: 1 } }) });
  await expect(rowMark(page, one.title)).toBeVisible();
  await page.clock.fastForward('11:00');
  await expect(nudge(page, two.title)).toHaveClass(/\bneeds\b/);
  await expect(rowMark(page, two.title)).toBeHidden();
  await expect(rowMark(page, one.title)).toBeVisible();
  await page.clock.fastForward('30:00');
  await expect(nudge(page)).toHaveClass(/\bneeds\b/);
  await expect(rowMark(page, one.title)).toBeHidden();
});

// The `news` option says whether news after the set-aside mark shows now or waits for the day: waiting, it is muted as the reasons before the mark are.
test('with news "wait", news after the set-aside mark stays muted and uncounted until its day comes', async ({ app, page }) => {
  await page.clock.install({ time: new Date(2026, 9, 30, 8, 0) });
  const due = new Date(2026, 9, 30, 8, 10).getTime();
  await app.boot({ ...fixture(), settings: withOptions({ news: 'wait' }), needsYou: { [one.id]: [{ type: 'app.was-running', at: 20, how: 'quit' }] }, ...asideFor({ [one.id]: { due, at: 10 } }) });
  await expect(nudge(page)).toHaveAttribute('data-tooltip', 'Needs you — was running when the app quit (read)');
  await expect(nudge(page)).toHaveClass(/\backed\b/);
  await page.clock.fastForward('11:00');
  await expect(nudge(page)).toHaveAttribute('data-tooltip', 'Needs you — was running when the app quit');
  await expect(nudge(page)).not.toHaveClass(/\backed\b/);
});

test('with news "show", the default, news after the set-aside mark shows and counts at once', async ({ app, page }) => {
  await app.boot({ ...fixture(), needsYou: { [one.id]: [{ type: 'app.was-running', at: 20, how: 'quit' }] }, ...asideFor({ [one.id]: { due: null, at: 10 } }) });
  await expect(nudge(page)).toHaveAttribute('data-tooltip', 'Needs you — was running when the app quit');
  await expect(nudge(page)).not.toHaveClass(/\backed\b/);
  await expect(switcherRollUp(page, 'demo')).toHaveClass(/\bneeds\b/);
});

// The day coming is news, so it takes the read mark off, as a new needs-you reason does: what comes due is never born read.
test('a session marked read whose day comes is unread again, with the reasons it had', async ({ app, page }) => {
  await page.clock.install({ time: new Date(2026, 9, 30, 8, 0) });
  await app.boot({ ...fixture(), needsYou: { [one.id]: [{ type: 'app.was-running', at: 5, how: 'quit' }] }, ...asideFor({ [one.id]: { due: new Date(2026, 9, 30, 8, 10).getTime(), at: 10 } }) });
  await nudge(page).click();
  await page.clock.fastForward('11:00');
  await expect(nudge(page)).toHaveAttribute('data-tooltip', 'Needs you — was running when the app quit');
  await expect(nudge(page)).not.toHaveClass(/\backed\b/);
});

test('a session marked read whose day comes is unread again, with the reminder', async ({ app, page }) => {
  await page.clock.install({ time: new Date(2026, 9, 30, 8, 0) });
  await app.boot({ ...fixture(), ...asideFor({ [one.id]: { due: new Date(2026, 9, 30, 8, 10).getTime(), at: 10 } }) });
  await app.emit('onSessionStatus', one.id, 'ready', '', 'Stop');
  await nudge(page).click();
  await expect(nudge(page)).toHaveClass(/\backed\b/);
  await page.clock.fastForward('11:00');
  await expect(nudge(page)).toHaveAttribute('data-tooltip', /A set-aside date came, vr 30 okt, 08:10/);
  await expect(nudge(page)).not.toHaveClass(/\backed\b/);
});

test('a needs-you mark from before the set-aside mark is muted, read-looking and counted nowhere, and keeps its reason for when the day comes', async ({ app, page }) => {
  await app.boot({ ...fixture(), needsYou: { [one.id]: [{ type: 'app.was-running', at: 5, how: 'quit' }] }, ...asideFor({ [one.id]: { due: null, at: 10 } }) });
  await expect(nudge(page)).toHaveClass(/\bneeds\b.*\backed\b|\backed\b.*\bneeds\b/);
  await expect(nudge(page)).toHaveAttribute('data-tooltip', 'Needs you — was running when the app quit (read)');
  await expect(tab(page, one.title).locator('.nudge')).toHaveClass(/\backed\b/);
  await expect(switcherRollUp(page, 'demo')).not.toHaveClass(/\bneeds\b/);
});

test('a muted session whose claude is ready shows ready over the mark and counts, as one whose claude asks does', async ({ app, page }) => {
  await app.boot({ ...fixture(), needsYou: { [one.id]: [{ type: 'app.was-running', at: 5, how: 'quit' }] }, ...asideFor({ [one.id]: { due: null, at: 10 } }) });
  await startLive(page, app);
  await app.emit('onSessionStatus', one.id, 'ready', '', 'Stop');
  await expect(nudge(page)).toHaveClass(/\bready\b/);
  await expect(nudge(page)).not.toHaveClass(/\backed\b|\bneeds\b/);
  await expect(switcherRollUp(page, 'demo')).toHaveClass(/\bready\b/);

  await app.emit('onSessionStatus', one.id, 'waiting', '', 'PermissionRequest');
  await expect(switcherRollUp(page, 'demo')).toHaveClass(/\bwaiting\b/);
});

test('a day coming on a session that already needs you keeps its reason, and lights it up again', async ({ app, page }) => {
  await page.clock.setFixedTime(THURSDAY);
  await app.boot({ ...fixture(), needsYou: { [one.id]: [{ type: 'app.was-running', at: 5, how: 'quit' }] }, ...asideFor({ [one.id]: { due: new Date(2026, 9, 28).getTime(), at: 10 } }) });
  await expect(nudge(page)).toHaveClass(/\bneeds\b/);
  await expect(nudge(page)).not.toHaveClass(/\backed\b/);
  await expect(nudge(page)).toHaveAttribute('data-tooltip', 'Needs you — was running when the app quit');
});

test('a needs-you mark after the set-aside mark is news, shown and counted in full', async ({ app, page }) => {
  await app.boot({ ...fixture(), needsYou: { [one.id]: [{ type: 'app.was-running', at: 20, how: 'quit' }] }, ...asideFor({ [one.id]: { due: null, at: 10 } }) });
  await expect(nudge(page)).toHaveClass(/\bneeds\b/);
  await expect(nudge(page)).not.toHaveClass(/\backed\b/);
  await expect(switcherRollUp(page, 'demo')).toHaveClass(/\bneeds\b/);
});

test('a prompt there settles both marks', async ({ app, page }) => {
  await app.boot({ ...fixture(), needsYou: { [one.id]: [{ type: 'app.was-running', at: 5, how: 'quit' }] }, ...asideFor({ [one.id]: { due: null, at: 10 } }) });
  await startLive(page, app);
  await app.emit('onSessionStatus', one.id, 'busy', '', 'UserPromptSubmit', undefined, 'carry on');
  await expect(rowMark(page, one.title)).toBeHidden();
  await expect(nudge(page)).not.toHaveClass(/\bneeds\b/);
  expect(await app.calls('clearNeedsYou')).toEqual([[one.id, 'prompt']]);
  expect(await keeps(app)).toEqual([[one.id, null]]);
});

test("the bar's Set aside… unticks the sessions only once the dialog went ahead, a Cancel leaving them ticked", async ({ app, page }) => {
  await app.boot(fixture());
  await tickBoth(page, one.title, two.title);
  const count = page.locator('#bulk-line .bulk-count');
  await expect(count).toHaveText('2 ticked');
  await barSetAside(page).click();
  await page.locator('#set-aside-cancel').click();
  await expect(dialog(page)).toBeHidden();
  await expect(count).toHaveText('2 ticked');
  await barSetAside(page).click();
  await choice(page, /^Whenever$/).click();
  await ok(page).click();
  await expect(dialog(page)).toBeHidden();
  await expect(count).toHaveText('0 ticked');
  expect((await keeps(app)).map(([id]) => id)).toEqual([one.id, two.id]);
});

/** Start the session's tab, so it runs. */
async function startLive(page: Page, app: ExperimentalApp): Promise<void> {
  await goLive(page, app, tabLabels(page).filter({ hasText: one.title }), 1);
}
