import type { Page } from '@playwright/test';
import type { OptionDecl } from '../../../src/shared/plugins/contract';
import { settingsFileWith } from '../support/fixture';
import { expect, test } from '../support/harness';
import { openSettings } from '../support/settings';
import { JOTTER } from './jotter';

// A plugin's window code reads its own options as the settings give them, else at their defaults, and hears them change (docs/plugins.md § Options).

const OPTIONS: OptionDecl[] = [
  { name: 'mood', kind: 'choice', values: ['calm', 'busy'], default: 'calm', words: 'Mood' },
  { name: 'tags', kind: 'list', words: 'Tags' },
  { name: 'greeting', kind: 'text', words: 'Greeting' },
];
const setup = { pluginWindows: [JOTTER], pluginsInForce: [{ name: 'acme/jotter', title: 'Jotter', options: OPTIONS, code: true, about: { version: '1.0.0', description: null, author: null, adds: [], requires: [] } }] };
const optionsRead = (page: Page): Promise<unknown> => page.evaluate(() => (window as unknown as { acmeOptions?: unknown }).acmeOptions);

test('window code reads each option the settings give, the others at their defaults, and leaves out one given wrong', async ({ app, page }) => {
  await app.boot({ ...setup, settings: settingsFileWith('settings.json', { plugins: { 'acme/jotter': { options: { greeting: 'hi', tags: 'not a list' } } } }) });
  // `tags` given as a text is left out on its own, as the script's would be; it has no default, so it is not there at all.
  await expect.poll(() => optionsRead(page)).toEqual({ mood: 'calm', greeting: 'hi' });
});

test('window code reads its options in its activate already, as the settings give them, when they come after its parts', async ({ app, page }) => {
  await app.boot({ ...setup, heldFromStart: ['getSettings'], settings: settingsFileWith('settings.json', { plugins: { 'acme/jotter': { options: { mood: 'busy' } } } }) });
  await expect.poll(async () => (await app.calls('getPluginSessions')).length).toBeGreaterThan(0);
  await app.release('getSettings');
  await expect.poll(() => page.evaluate(() => (window as unknown as { acmeFirstOptions?: unknown }).acmeFirstOptions)).toEqual({ mood: 'busy' });
});

test('window code hears a change Settings saves to its options', async ({ app, page }) => {
  await app.boot(setup);
  await expect.poll(() => optionsRead(page)).toEqual({ mood: 'calm' });
  const dialog = await openSettings(page, 'Plugins');
  await dialog.getByLabel('Mood').selectOption('busy');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect.poll(() => optionsRead(page)).toEqual({ mood: 'busy' });
});
