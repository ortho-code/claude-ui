/**
 * THE TABS PLUGIN THE APP SHIPS, by name, for the places the app's own code knows it, for a reason that ends: moving what the app kept of the tabs before they were a plugin, once.
 */

/** The plugin, by its name. */
export const TABS = 'claude-ui/tabs';

/** Close tab, by its full name, which `sessionActions` named `close` while it was the app's item. */
export const TABS_CLOSE = `${TABS}/close`;

/** The tabs' field of the query and their mark, by full name: a session with a tab, which `is:working` named while it was the app's. */
export const TABS_OPEN = `${TABS}/open`;
