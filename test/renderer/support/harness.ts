import { ticketsNeedsYou, ticketsReport, registerMainKinds } from '../../tickets';
import { test as plainTest, type App } from './boot';
import type { BridgeFixture } from './fixture';

export * from './boot';
export { filedIn, GROUP_MOVE, groupKeeps } from '../../../bundled/plugins/claude-ui/groups/test/window/groups';
export { CHILD_MARK, parentKeeps } from '../../../bundled/plugins/claude-ui/parents/test/window/parents';

// The checks' own process reads the views as main does, so it is given the kinds of link as main's start-up gives them.
registerMainKinds();

/** What the app's own checks boot with beside the shipped plugins every check has in use, unless a check gives its own: the tickets fixture, its needs-you types among the app's and its kinds of link, with no links of a session yet. */
const withTickets = (overrides: Partial<BridgeFixture>): Partial<BridgeFixture> => ({ bundledNeedsYou: ticketsNeedsYou(), pluginLinks: [ticketsReport({})], ...overrides });

/** The app's own window checks' `test`: the window booted with the tickets fixture's kinds of link. */
export const test = plainTest.extend<{ app: App }>({
  app: async ({ app }, use) => {
    await use({ ...app, boot: (overrides = {}) => app.boot(withTickets(overrides)), bootPluginWindow: (self, overrides = {}) => app.bootPluginWindow(self, withTickets(overrides)) });
  },
});
