import { settingsFileWith } from '../support/fixture';
import { expect, test } from '../support/harness';
import { openSettings } from '../support/settings';

// How a session's menu is reshaped is `sessionActions` in settings.json, set there by hand; Settings' Appearance section says so, and says what is wrong with it: a mistake in its shape, and each name it gives that matches no item there is now.

test('a mistake in the shape of sessionActions shows under its group and marks the Appearance section', async ({ app, page }) => {
  await app.boot({ settings: settingsFileWith('settings.json', { sessionActions: { hidden: 'scheduled' } }) });
  const dialog = await openSettings(page, 'Appearance');
  await expect(dialog.getByRole('tab', { name: 'Appearance' })).toHaveClass(/\bhas-mistake\b/);
  await expect(dialog.locator('#settings-session-actions-problems')).toHaveText(`What sessionActions in settings.json changes is not used, so a session's menu is as the app ships it: "hidden" has to be a list of item names, such as ["scheduled"].`);
});

test('each name sessionActions gives that matches no item shows under its group, once, and marks the Appearance section; a name that matches one does not', async ({ app, page }) => {
  await app.boot({ settings: settingsFileWith('settings.json', { sessionActions: { places: [{ id: 'mine', items: ['fork', 'acme/gone/flag', '*'] }], hidden: ['acme/gone/flag', 'scheduled', 'nothing'] } }) });
  const dialog = await openSettings(page, 'Appearance');
  await expect(dialog.getByRole('tab', { name: 'Appearance' })).toHaveClass(/\bhas-mistake\b/);
  await expect(dialog.locator('#settings-session-actions-problems > *')).toHaveText([
    'Not used, in sessionActions in settings.json: "acme/gone/flag" names no item there is now, such as an action of a plugin switched off, or of one whose code has not loaded yet.',
    'Not used, in sessionActions in settings.json: "nothing" names no item there is now, such as an action of a plugin switched off, or of one whose code has not loaded yet.',
  ]);
});

test('sessionActions naming only items there are leaves the Appearance section unmarked', async ({ app, page }) => {
  await app.boot({ settings: settingsFileWith('settings.json', { sessionActions: { places: [{ id: 'mine', items: ['fork'] }], hidden: ['scheduled'] } }) });
  const dialog = await openSettings(page, 'Appearance');
  await expect(dialog.getByRole('tab', { name: 'Appearance' })).not.toHaveClass(/\bhas-mistake\b/);
  await expect(dialog.locator('#settings-session-actions-problems > *')).toHaveCount(0);
});
