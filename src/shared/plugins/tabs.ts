/** The tabs' full name: the app's own code until they are a shipped plugin, which main keeps data for as for a plugin in force. */
export const TABS = 'claude-ui/tabs';

/** The tabs as main counts them among the plugins in force while they are the app's code: data of their own, and nothing their manifest would declare. */
export function tabsInForce(): { name: string; fields: never[]; holds: null; sorts: never[]; groupings: never[]; nestings: never[] } {
  return { name: TABS, fields: [], holds: null, sorts: [], groupings: [], nestings: [] };
}
