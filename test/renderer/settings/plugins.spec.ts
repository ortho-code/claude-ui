import { settingsFileWith } from '../support/fixture';
import { expect, test } from '../support/harness';
import { openSettings } from '../support/settings';

// Which plugins are switched off is `plugins` in settings.json, set there by hand; Settings' Plugins section says so, and says what is wrong with it.

test('a mistake in plugins shows under its group and marks the Plugins section', async ({ app, page }) => {
  await app.boot({ settings: settingsFileWith('settings.json', { plugins: { artifacts: { enabled: 'no' } } }) });
  const dialog = await openSettings(page, 'Plugins');
  await expect(dialog.getByRole('tab', { name: 'Plugins' })).toHaveClass(/\bhas-mistake\b/);
  await expect(dialog.locator('#settings-plugins-problems')).toHaveText('What plugins in settings.json changes is not used, so every plugin is in force: artifacts.enabled is not true or false.');
});

test('plugins switched off in settings.json show no mistake', async ({ app, page }) => {
  await app.boot({ settings: settingsFileWith('settings.json', { plugins: { artifacts: { enabled: false } } }) });
  const dialog = await openSettings(page, 'Plugins');
  await expect(dialog.getByRole('tab', { name: 'Plugins' })).not.toHaveClass(/\bhas-mistake\b/);
  await expect(dialog.locator('#settings-plugins-problems')).toHaveText('');
});
