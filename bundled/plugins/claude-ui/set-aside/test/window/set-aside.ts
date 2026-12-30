import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { readPlugin, type PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';
import { expect, row, settingsFileWith, tab, type ExperimentalApp } from '@ortho-code/claude-ui-plugin-kit/window/experimental';

/** This plugin's name, under which the app keeps its part beside each session. */
export const SET_ASIDE = 'claude-ui/set-aside';

/** The plugin's needs-you type, by its full name. */
export const REMINDER = `${SET_ASIDE}/reminder` as const;

/** This plugin, as the app reads it. */
export const readSetAside = (): Promise<PluginRead> => readPlugin(path.resolve(__dirname, '../..'));

/** A settings.json giving the plugin `options`, beside the rest of `more`. */
export const withOptions = (options: Readonly<Record<string, unknown>>, more: Readonly<Record<string, unknown>> = {}): ReturnType<typeof settingsFileWith> =>
  settingsFileWith('settings.json', { ...more, plugins: { [SET_ASIDE]: { options } } });

/** What the plugin keeps beside a session it set aside. */
export interface Part {
  due: number | null;
  at: number;
  holds: number | true;
}

/** Parts beside each session, by its id, to boot with as `sessionData`: each set aside until `due` since `at`, its reasons from before then held back. */
export const asideFor = (marks: Readonly<Record<string, { due: number | null; at: number }>>): { sessionData: Record<string, Record<string, Part>> } => ({
  sessionData: { [SET_ASIDE]: Object.fromEntries(Object.entries(marks).map(([id, { due, at }]) => [id, { due, at, holds: at }])) },
});

/** The plugin's parts as the stand-in for main holds them now. */
export const partsNow = (page: Page): Promise<Record<string, unknown>> => page.evaluate((name) => window.__claudeUiFixture.sessionData[name] ?? {}, SET_ASIDE);

/** What the plugin asked main to keep beside each session, in turn: the session and the part, null for none. */
export const keeps = async (app: ExperimentalApp): Promise<[string, unknown][]> => (await app.calls('keepPluginSession')).flatMap(([plugin, id, part]) => (plugin === SET_ASIDE ? [[id as string, part]] : []));

/** The mark's class, as the app draws a plugin's mark. */
const MARK = '.claude-ui--set-aside--set-aside-badge';

/** The session's bookmark on its row. */
export const rowMark = (page: Page, title: string): Locator => row(page, title).locator(MARK);

/** The session's bookmark on each surface that draws one: its row and its tab. */
export const marks = (page: Page, title: string): Locator[] => [rowMark(page, title), tab(page, title).locator(MARK)];

export const dialog = (page: Page): Locator => page.locator('#set-aside-overlay');
export const choices = (page: Page): Locator => page.locator('#set-aside-choices button');
export const choice = (page: Page, name: RegExp): Locator => page.locator('#set-aside-choices button', { hasText: name });
export const ok = (page: Page): Locator => page.locator('#set-aside-ok');

/** Open a session's menu from its row's kebab, and answer one of its items. */
export async function menuItem(page: Page, title: string, item: string): Promise<Locator> {
  await row(page, title).locator('.session-kebab').click();
  return page.locator('.kebab-menu:not(.submenu) button.menu-row', { hasText: new RegExp(`^${item}$`) });
}

/** Open Set aside… from a session's row. */
export async function openSetAside(page: Page, title: string): Promise<void> {
  await (await menuItem(page, title, 'Set aside…')).click();
  await expect(dialog(page)).toBeVisible();
}

/** Set a session aside from its row, by one of the dialog's choices, its line left as it is. */
export async function setAsideBy(page: Page, title: string, name: RegExp): Promise<void> {
  await openSetAside(page, title);
  await choice(page, name).click();
  await ok(page).click();
  await expect(dialog(page)).toBeHidden();
}

/** Tick two sessions in the list, by Select… in the first one's menu. */
export async function tickBoth(page: Page, first: string, second: string): Promise<void> {
  await (await menuItem(page, first, 'Select…')).click();
  await row(page, second).click();
}

/** Set aside… in the bar of selecting several. */
export const barSetAside = (page: Page): Locator => page.locator('#bulk-bar button', { hasText: /^Set aside…$/ });

/** A local moment in the window's time zone, as the dialog works it out. */
export const momentInPage = (page: Page, year: number, month: number, day: number, hours: number, minutes: number): Promise<number> =>
  page.evaluate(([y, mo, d, h, mi]) => new Date(y, mo, d, h, mi).getTime(), [year, month, day, hours, minutes] as const);

/** The labels of the tab bar's tabs. */
export const tabLabels = (page: Page): Locator => page.locator('#tabbar .tab .tab-label');

/** A project's roll-up of its sessions' states in the project switcher. */
export const switcherRollUp = (page: Page, name: string): Locator =>
  page.locator('.switcher-item').filter({ has: page.locator('.switcher-item-name', { hasText: new RegExp(`^${name}$`) }) }).locator('.switcher-roll-up');

/** Open Settings on `section`, and answer the dialog. */
export async function openSettings(page: Page, section: string): Promise<Locator> {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await expect(settings).toBeVisible();
  await settings.getByRole('tab', { name: section, exact: true }).click();
  await expect(settings.getByRole('tabpanel', { name: section, exact: true })).toBeVisible();
  return settings;
}
