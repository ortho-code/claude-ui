import { fieldsOf, unknownFields } from '../helpers/fields';
import { SESSION_SORT_FIELDS, type SessionFieldManifest, type SessionSortManifest } from '@ortho-code/claude-ui-plugin-kit';
import { fullName } from './full-names';
import { checkList, isObject, ownId, requiredText, type Said } from './manifest-fields';

/**
 * A PLUGIN'S ORDERS OF SESSIONS (decision 0392): declared in its manifest over its own session fields, so a view's section names one by its full name and it sorts from the window's first draw, before any of the plugin's code loads.
 * Each puts the sessions its `within` field holds of first, by its `by` moment, the soonest first and those with none after, then the rest; ties by the newest needs-you reason, then the id.
 */

/** A plugin's sort as the app reads it: its full name, its plugin, its words in a view's card, and where in the plugin's part its moment and its `within` field read. */
export interface SessionSort {
  name: string;
  plugin: string;
  words: string;
  /** Where in the part the moment it sorts by is, a JSON Pointer. */
  by: string;
  /** Where in the part what puts a session among the first is, a JSON Pointer; null to sort every session by its moment. */
  within: string | null;
}

/** One entry of `sorts`, checked against the plugin's own session fields: null with each mistake said. */
function checkSessionSort(raw: unknown, at: string, fields: readonly SessionFieldManifest[], taken: Set<string>, said: Said): SessionSortManifest | null {
  if (!isObject(raw)) {
    said.problems.push(`${at} is not an object.`);
    return null;
  }
  const field = fieldsOf(raw, SESSION_SORT_FIELDS);
  const id = ownId(field('id'), at, taken, 'sort', said);
  const words = requiredText(field('words'), `${at}.words`, said);
  const by = requiredText(field('by'), `${at}.by`, said);
  const byField = fields.find((one) => one.id === by && one.kind === 'moment');
  if (by !== null && byField === undefined) said.problems.push(`${at}.by ${by} is not one of the plugin's session fields of kind "moment".`);
  const within = field('within') ?? null;
  const withinField = within === null ? null : fields.find((one) => one.id === within && one.kind !== 'moment');
  if (within !== null && withinField === undefined) said.problems.push(`${at}.within ${JSON.stringify(within)} is not one of the plugin's session fields of kind "is" or "has".`);
  for (const other of unknownFields(raw, SESSION_SORT_FIELDS)) said.notes.push(`${at}: ${other} is not a field this build reads; it is ignored.`);
  if (id === null || words === null || byField === undefined || withinField === undefined) return null;
  taken.add(id);
  return { id, words, by: byField.id, within: withinField === null ? null : withinField.id };
}

/** A manifest's `sorts`, checked against its `sessionFields`. */
export function checkSessionSorts(raw: unknown, fields: readonly SessionFieldManifest[], said: Said): SessionSortManifest[] {
  if (raw === undefined) return [];
  const taken = new Set<string>();
  return checkList(raw, 'sorts', said, (entry, at) => checkSessionSort(entry, at, fields, taken, said));
}

/** Plugin `plugin`'s sort as the app reads it, its fields' ids turned into where they read in the part. */
export function sessionSortOf(plugin: string, sort: SessionSortManifest, fields: readonly SessionFieldManifest[]): SessionSort {
  const from = (id: string): string => fields.find((field) => field.id === id)?.from ?? '';
  return { name: fullName(plugin, sort.id), plugin, words: sort.words, by: from(sort.by), within: sort.within === null ? null : from(sort.within) };
}

/** The sorts of the plugins in force, given by whatever starts a process; none until then. */
let registered: readonly SessionSort[] = [];

/** The plugins' sorts, from now on; a second call replaces the first. */
export function registerSessionSorts(sorts: readonly SessionSort[]): void {
  registered = sorts;
}

/** The plugins' sorts given last. */
export const sessionSorts = (): readonly SessionSort[] => registered;
