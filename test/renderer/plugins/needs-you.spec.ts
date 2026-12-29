import * as path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { readPlugin } from '../../../packages/plugin-kit/src/testing';
import { expect, row, session, settingsFileWith, test } from '../../../packages/plugin-kit/src/window/experimental';
import { switcherRollUp } from '../support/window';

// A plugin holds a session's needs-you reasons back, by a hold its manifest points into its part, and marks and settles a type of its own its code alone marks (docs/plugins.md § Needs-you types).

const one = session({ id: '00000000-0000-4000-8000-0000000000a1', title: 'Held work' });
const later = (): ReturnType<typeof readPlugin> => readPlugin(path.resolve(__dirname, '../../fixtures/plugins/acme/later'));
const WAS_RUNNING = { type: 'app.was-running' as const, at: 5, how: 'quit' as const };
const dot = (page: Page): Locator => row(page, one.title).locator('.nudge');
const NOW = 1_000;

/** Press `item` in the session's row menu. */
async function press(page: Page, item: string): Promise<void> {
  await row(page, one.title).locator('.session-kebab').click();
  await page.locator('.kebab-menu:not(.submenu) button.menu-row', { hasText: new RegExp(`^${item}$`) }).click();
}

test('a plugin read without problems declares a type of its own that names no kind', async () => {
  const read = await later();
  expect(read.problems).toEqual([]);
  expect(read.types.map((type) => [type.id, type.of])).toEqual([['acme/later/nudge', null]]);
});

test("a plugin's hold reads a session's reasons as read from the first draw, and letting go shows them again", async ({ app, page }) => {
  await app.boot({ plugins: [await later()], sessions: [one], needsYou: { [one.id]: [WAS_RUNNING] }, sessionData: { 'acme/later': { [one.id]: { holds: true } } } });
  await expect(dot(page)).toHaveClass(/\backed\b/);
  await expect(switcherRollUp(page, 'demo')).not.toHaveClass(/\bneeds\b/);
  await press(page, 'Let go');
  await expect(dot(page)).not.toHaveClass(/\backed\b/);
  await expect(switcherRollUp(page, 'demo')).toHaveClass(/\bneeds\b/);
});

test('a hold up to a moment holds back what came before it, and not a reason after it', async ({ app, page }) => {
  await page.addInitScript((now) => ((window as unknown as { acmeNow: number }).acmeNow = now), NOW);
  await app.boot({ plugins: [await later()], sessions: [one], needsYou: { [one.id]: [WAS_RUNNING] } });
  await press(page, 'Hold back until now');
  await expect(dot(page)).toHaveClass(/\backed\b/);
  await app.boot({ plugins: [await later()], sessions: [one], needsYou: { [one.id]: [{ ...WAS_RUNNING, at: NOW + 1 }] }, sessionData: { 'acme/later': { [one.id]: { holds: NOW } } } });
  await expect(dot(page)).not.toHaveClass(/\backed\b/);
});

test('a plugin marks its own type, only where nothing needs you yet with ifNone, settles it as the plugin, and puts it back', async ({ app, page }) => {
  await page.addInitScript((now) => ((window as unknown as { acmeNow: number }).acmeNow = now), NOW);
  await app.boot({ plugins: [await later()], sessions: [one] });
  await press(page, 'Nudge');
  await expect(dot(page)).toHaveAttribute('data-tooltip', /later nudged you/i);
  expect(await app.calls('markNeedsYou')).toEqual([[[one.id], [{ type: 'acme/later/nudge', at: NOW }]]]);
  // A second nudge finds the session needing you already.
  await press(page, 'Nudge');
  expect(await app.calls('markNeedsYou')).toHaveLength(1);
  await press(page, 'Settle nudge');
  await expect(dot(page)).not.toHaveAttribute('data-tooltip', /later nudged you/i);
  expect(await app.calls('settleNeedsYouOf')).toEqual([[[one.id], 'acme/later/nudge', 'acme/later']]);
  await press(page, 'Put nudge back');
  await expect(dot(page)).toHaveAttribute('data-tooltip', /later nudged you/i);
});

test('a type of its own switched off marks nothing', async ({ app, page }) => {
  await page.addInitScript((now) => ((window as unknown as { acmeNow: number }).acmeNow = now), NOW);
  await app.boot({ plugins: [await later()], sessions: [one], settings: settingsFileWith('settings.json', { needsYou: { 'acme/later/nudge': { enabled: false } } }) });
  await press(page, 'Nudge');
  await expect(dot(page)).not.toHaveAttribute('data-tooltip', /later nudged you/i);
  expect(await app.calls('markNeedsYou')).toEqual([]);
});
