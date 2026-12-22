/**
 * THE PARENTS PLUGIN THE APP SHIPS, by name, for the one place the app's own code knows it, for a reason that ends: moving what the app kept of pieces of work before they were a plugin, once.
 */

/** The plugin, by its name. */
export const PARENTS = 'claude-ui/parents';

/** Its fields of the query, `is:` values, by full name. */
export const PARENTS_PARENT = `${PARENTS}/parent`;
export const PARENTS_CHILD = `${PARENTS}/child`;

/** Its menu items by full name, each by the name the app's own item had. */
export const PARENTS_ITEMS: ReadonlyMap<string, string> = new Map([
  ['make-parent', `${PARENTS}/make`],
  ['remove-parent', `${PARENTS}/remove`],
  ['attach-to-parent', `${PARENTS}/attach`],
  ['detach-from-parent', `${PARENTS}/detach`],
  ['new-from-here', `${PARENTS}/new-from-here`],
]);
