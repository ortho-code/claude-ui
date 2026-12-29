import type { Locator, Page } from '@playwright/test';
import { expect } from './boot';

/** The part of the window's app this presses through, which the app's own checks and a plugin's each have. */
interface Pressed {
  calls(name: 'startTerminal'): Promise<unknown[][]>;
  emit(name: 'onTerminalData', pty: number, data: string): Promise<number>;
}

/** Press `open`, a session's row or tab, and let its claude print, so the tab on show is live; the stand-in numbers its ptys from 1, and `pty` is the one this start gets. */
export async function goLive(page: Page, app: Pressed, open: Locator, pty = 1): Promise<void> {
  await open.click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(pty);
  expect(await app.emit('onTerminalData', pty, 'claude is here')).toBe(1);
  await expect(page.locator('#term-placeholder')).toBeHidden();
}
