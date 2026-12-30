import type { AppApi } from '@ortho-code/claude-ui-plugin-kit/app';
import type { Page } from '@playwright/test';
import type { PluginWindow } from '../../../src/shared/plugins/window';
import { fixturePluginBase } from '../support/fixture-plugins';

/** The board fixture plugin as main tells the window of it: window code alone, loaded as the window starts, whose API a check drives. */
export const BOARD: PluginWindow = { name: 'acme/board', title: 'Board', requires: [], recommends: [], unread: null, base: fixturePluginBase('acme/board'), window: { entry: 'window.js', styles: [], api: 1, start: true }, opens: null, bundled: false, panelTypes: [], main: false, tokens: {}, marks: [] };

export type BoardWindow = Window & { acmeBoard?: AppApi; acmeLinksHeard?: number; acmeFinishAnswered?: boolean; acmeStarted?: string; acmePressed?: string };

/** Wait until the board's code was given its API. */
export async function boardLoaded(page: Page): Promise<void> {
  await page.waitForFunction(() => (window as unknown as BoardWindow).acmeBoard !== undefined);
}
