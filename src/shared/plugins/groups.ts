import { APP_GROUPING } from './groupings';

/**
 * THE GROUPS PLUGIN THE APP SHIPS, by name, for the one place the app's own code knows it, for a reason that ends: moving what the app kept of groups before they were a plugin, once.
 */

/** The plugin, by its name. */
export const GROUPS = 'claude-ui/groups';

/** Its grouping and the field of the query it gives, `group`, by full name. */
export const GROUPS_GROUP = APP_GROUPING;

/** Its menu item, Move to group, by full name. */
export const GROUPS_MOVE = `${GROUPS}/move`;
