import type { Locator, Page } from '@playwright/test';
import type { PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';
import { expect, session, test } from '@ortho-code/claude-ui-plugin-kit/window/experimental';
import { choices, menuItem, openSettings, readSetAside, SET_ASIDE, withOptions } from './set-aside';

// The plugin's options in Settings › Plugins: a dropdown for what a running session's claude and its news do, and fields for the choices and their time of day, each at its default until the settings give it; a wrong choices list or time is said under the window, and the default is used.
const one = session({ id: '00000000-0000-4000-8000-0000000000f3', title: 'Set aside' });
// Thursday 29 October 2026, mid-afternoon, in the window's own time zone.
const THURSDAY = new Date(2026, 9, 29, 15, 30);
const DEFAULT_CHOICES = ['Tomorrow (vr 30 okt, 09:00)', 'In 1 week (do 5 nov, 09:00)', 'Pick a date…', 'Whenever'];
const NOT_READ = 'is not a choice set aside reads: write "whenever", "in 30m", "in 2h", "in 3d 14:00", "in 1w", "tomorrow 09:00" or "next monday 09:00", a time only where a day is.';

let setAside: PluginRead;
test.beforeAll(async () => {
  setAside = await readSetAside();
});

const onDisk = (page: Page): Promise<unknown> => page.evaluate(() => window.__claudeUiFixture.settings.json);
/** An option's control by its words exactly. */
const field = (dialog: Locator, words: string): Locator => dialog.getByLabel(words, { exact: true });
const RUNNING = 'When a running session is set aside: stop it and close its tab, stop it, or keep it running';
const NEWS = 'News while set aside: show it at once, or wait for its day';
const CHOICES = 'The choices, such as tomorrow, in 2h, next monday 09:00 or whenever';
const TIME = 'Time of day for a choice without one, as HH:MM';

/** Open Set aside… from the session's row and answer its choices. */
async function choicesOffered(page: Page): Promise<Locator> {
  await (await menuItem(page, one.title, 'Set aside…')).click();
  return choices(page);
}

/** A problem the plugin said under the window. */
const said = (page: Page, text: string): Locator => page.locator('.panel-note').getByText(`${SET_ASIDE}: ${text}`, { exact: true });

test('Settings › Plugins shows Set aside with a dropdown for each choice option and a field for the choices and the time, each at its default', async ({ app, page }) => {
  await app.boot({ plugins: [setAside] });
  const dialog = await openSettings(page, 'Plugins');
  const block = dialog.locator(`.settings-plugin[data-plugin="${SET_ASIDE}"]`);
  await expect(block.locator('.dialog-label')).toHaveText('Set aside');
  await expect(field(dialog, RUNNING).locator('option')).toHaveText(['stop-close', 'stop', 'keep']);
  await expect(field(dialog, RUNNING)).toHaveValue('stop-close');
  await expect(field(dialog, NEWS).locator('option')).toHaveText(['show', 'wait']);
  await expect(field(dialog, NEWS)).toHaveValue('show');
  await expect(field(dialog, CHOICES)).toHaveValue('tomorrow, in 1w, whenever');
  await expect(field(dialog, TIME)).toHaveValue('09:00');
});

test('each option changed in Settings is saved into settings.json under the plugin, and shows so when Settings opens again', async ({ app, page }) => {
  await app.boot({ plugins: [setAside] });
  let dialog = await openSettings(page, 'Plugins');
  await field(dialog, RUNNING).selectOption('keep');
  await field(dialog, NEWS).selectOption('wait');
  await field(dialog, CHOICES).fill('next monday 08:00,  in 2h ,whenever');
  await field(dialog, TIME).fill('17:30');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  expect(await onDisk(page)).toEqual({ plugins: { [SET_ASIDE]: { options: { running: 'keep', news: 'wait', choices: ['next monday 08:00', 'in 2h', 'whenever'], time: '17:30' } } } });

  dialog = await openSettings(page, 'Plugins');
  await expect(field(dialog, RUNNING)).toHaveValue('keep');
  await expect(field(dialog, NEWS)).toHaveValue('wait');
});

test("Set aside…'s dated choices come due at the time the options say, and Pick a date…'s time starts at it", async ({ app, page }) => {
  await page.clock.setFixedTime(THURSDAY);
  await app.boot({ plugins: [setAside], sessions: [one], settings: withOptions({ time: '17:30' }) });
  await expect(await choicesOffered(page)).toHaveText(['Tomorrow (vr 30 okt, 17:30)', 'In 1 week (do 5 nov, 17:30)', 'Pick a date…', 'Whenever']);
  await expect(page.locator('#set-aside-time')).toHaveValue('17:30');
});

test('choices saved in Settings are what Set aside… offers at once', async ({ app, page }) => {
  await page.clock.setFixedTime(THURSDAY);
  await app.boot({ plugins: [setAside], sessions: [one] });
  const dialog = await openSettings(page, 'Plugins');
  await field(dialog, CHOICES).fill('next monday 08:00,  in 2h ,whenever');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(await choicesOffered(page)).toHaveText(['In 2 hours (do 29 okt, 17:30)', 'Next Monday (ma 2 nov, 08:00)', 'Pick a date…', 'Whenever']);
});

test("a list in the file with a choice that does not read is not used and is said under the window, the default choices in force", async ({ app, page }) => {
  await page.clock.setFixedTime(THURSDAY);
  await app.boot({ plugins: [setAside], sessions: [one], settings: withOptions({ choices: ['in 2h', 'in 2x'] }) });
  await expect(said(page, `its choices are not used: "in 2x" ${NOT_READ}`)).toBeVisible();
  await expect(await choicesOffered(page)).toHaveText(DEFAULT_CHOICES);
});

test('a choice that does not read, saved in Settings, is said under the window, and Set aside… keeps the default choices', async ({ app, page }) => {
  await page.clock.setFixedTime(THURSDAY);
  await app.boot({ plugins: [setAside], sessions: [one] });
  const dialog = await openSettings(page, 'Plugins');
  await field(dialog, CHOICES).fill('tomorrow, nxt monday');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(said(page, `its choices are not used: "nxt monday" ${NOT_READ}`)).toBeVisible();
  await expect(await choicesOffered(page)).toHaveText(DEFAULT_CHOICES);
});

test('a time in the file that is not a time of day is said under the window, and 09:00 is used', async ({ app, page }) => {
  await page.clock.setFixedTime(THURSDAY);
  await app.boot({ plugins: [setAside], sessions: [one], settings: withOptions({ time: '9 o clock' }) });
  await expect(said(page, 'its time "9 o clock" is not a time of day as "HH:MM", so 09:00 is used.')).toBeVisible();
  await expect(await choicesOffered(page)).toHaveText(DEFAULT_CHOICES);
});

test('the line naming a wrong time goes once the time is right', async ({ app, page }) => {
  await app.boot({ plugins: [setAside], settings: withOptions({ time: '9 am' }) });
  const line = page.locator('.panel-note', { hasText: 'is not a time of day as "HH:MM"' });
  await expect(line).toBeVisible();
  await app.settingsOnDisk(withOptions({ time: '10:00' }));
  await expect(line).toHaveCount(0);
});
