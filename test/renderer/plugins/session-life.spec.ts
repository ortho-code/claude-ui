import type { Page } from '@playwright/test';
import { session } from '../support/fixture';
import { expect, test } from '../support/harness';
import { row, toastButton } from '../support/window';
import { ACTIONS } from './actions';
import { JOTTER } from './jotter';

// A plugin's window code hears a prompt you typed and a finish, whose Undo calls back what it answered, and reads what a plugin it recommends offers while that one is loaded (docs/plugins.md § Window code).

const one = session({ id: '00000000-0000-4000-8000-0000000000e1', title: 'First work' });
const two = session({ id: '00000000-0000-4000-8000-0000000000e2', title: 'Second work' });
const fixture = { sessions: [one, two], openSessions: [one.id], history: { [one.id]: [] }, pluginWindows: [JOTTER] };

interface Heard { acmePrompts?: string[]; acmeFinished?: string[]; acmeUnfinished?: string[]; acmeRecommended?: string | null }
const heard = <K extends keyof Heard>(page: Page, key: K): Promise<Heard[K]> => page.evaluate((name: keyof Heard) => (window as unknown as Heard)[name], key) as Promise<Heard[K]>;

/** Press `item` in `title`'s row menu. */
async function press(page: Page, title: string, item: string): Promise<void> {
  await row(page, title).locator('.session-kebab').click();
  await page.locator('.kebab-menu button.menu-row', { hasText: new RegExp(`^${item}$`) }).click();
}

test("a prompt you type is heard with its session, a scheduled task's turn is not", async ({ app, page }) => {
  const tick = { prompt: 'Reply with the single word tick.', recurring: true, cron: 'Every minute' };
  await app.boot({ ...fixture, scheduledWhenStopped: { [one.id]: [tick] } });
  await app.emit('onSessionStatus', one.id, 'busy', '', 'UserPromptSubmit', undefined, tick.prompt);
  await app.emit('onSessionStatus', one.id, 'busy', '', 'UserPromptSubmit', undefined, 'what next?');
  await expect.poll(() => heard(page, 'acmePrompts')).toEqual([one.id]);
});

test("a finish is heard once written, and its Undo calls back what the plugin answered", async ({ app, page }) => {
  await app.boot(fixture);
  expect(await heard(page, 'acmeFinished')).toBeUndefined();
  await press(page, two.title, 'Finished');
  await expect.poll(() => heard(page, 'acmeFinished')).toEqual([two.id]);
  expect(await heard(page, 'acmeUnfinished')).toBeUndefined();
  await toastButton(page, 'Undo').click();
  await expect.poll(() => heard(page, 'acmeUnfinished')).toEqual([two.id]);
});

test('a plugin reads what the plugin it recommends offers while that one is loaded, and null without it', async ({ app, page }) => {
  await app.boot({ ...fixture, pluginWindows: [JOTTER, ACTIONS] });
  await press(page, two.title, 'Greet');
  await expect.poll(() => heard(page, 'acmeRecommended')).toBe('hello from acme/actions');
});

test('without the plugin it recommends, a plugin is still loaded and reads null', async ({ app, page }) => {
  await app.boot(fixture);
  await press(page, two.title, 'Greet');
  await expect.poll(() => heard(page, 'acmeRecommended')).toBeNull();
});
