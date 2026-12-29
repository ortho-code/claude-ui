import type { Locator, Page } from '@playwright/test';
import type { PluginWindow } from '../../../src/shared/plugins/window';
import { fixturePluginBase } from '../support/fixture-plugins';

/** The strip fixture plugin as main tells the window of it: window code alone, loaded as the window starts, drawing the sessions held in the terminal area with what a tab bar draws a tab with. */
export const STRIP: PluginWindow = { name: 'acme/strip', title: 'Strip', requires: [], recommends: [], unread: null, base: fixturePluginBase('acme/strip'), window: { entry: 'window.js', styles: [], api: 1, start: true }, opens: null, bundled: false, panelTypes: [], main: false, tokens: {}, marks: [] };

/** The strip the fixture draws. */
export const strip = (page: Page): Locator => page.locator('#acme-strip');

/** The strip's entry for session `id`. */
export const stripEntry = (page: Page, id: string): Locator => page.locator(`#acme-strip .acme-strip-entry[data-id="${id}"]`);
