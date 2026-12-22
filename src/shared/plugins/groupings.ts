import { fieldsOf, unknownFields } from '../helpers/fields';
import type { SessionGroup } from '../types';
import { SESSION_GROUPING_FIELDS, type SessionGroupingManifest } from './contract';
import { fullName } from './full-names';
import { checkList, isObject, ownId, requiredText, type Said } from './manifest-fields';
import { atPointer } from './session-fields';

/**
 * A PLUGIN'S GROUPING OF SESSIONS: a level of headings between a project and its sessions, declared in its manifest over its own data, so the list and the tab bar draw it from the window's first draw, before any of the plugin's code loads.
 * Its groups are a list in the plugin's own data (`app.data`), each `{ id, name, project }`, in the order they are drawn, an empty one included; each session's group is an id in its part beside the session.
 */

/** The grouping drawn unless the setting `grouping` names another: your own groups, which the app keeps itself until a plugin of its own declares them. */
export const APP_GROUPING = 'claude-ui/groups/group';

/** A plugin's grouping as the app reads it: its full name, its plugin, its words in the query's help, and where its groups and each session's group are. */
export interface SessionGrouping {
  name: string;
  plugin: string;
  words: string;
  /** Where in a session's part the id of its group is, a JSON Pointer. */
  of: string;
  /** Where in the plugin's own data the list of its groups is, a JSON Pointer. */
  groups: string;
}

/** Whether `raw` is a JSON Pointer, `""` for the whole. */
const isPointer = (raw: unknown): raw is string => typeof raw === 'string' && (raw === '' || raw.startsWith('/'));

/** One entry of `groupings`: null with each mistake said. */
function checkGrouping(raw: unknown, at: string, taken: Set<string>, said: Said): SessionGroupingManifest | null {
  if (!isObject(raw)) {
    said.problems.push(`${at} is not an object.`);
    return null;
  }
  const field = fieldsOf(raw, SESSION_GROUPING_FIELDS);
  const id = ownId(field('id'), at, taken, 'grouping', said);
  const words = requiredText(field('words'), `${at}.words`, said);
  const pointers = (['of', 'groups'] as const).map((name) => {
    const value = field(name);
    if (isPointer(value)) return value;
    said.problems.push(`${at}.${name} ${JSON.stringify(value)} is not a JSON Pointer, such as "/group", or "" for the whole.`);
    return null;
  });
  for (const other of unknownFields(raw, SESSION_GROUPING_FIELDS)) said.notes.push(`${at}: ${other} is not a field this build reads; it is ignored.`);
  const [of, groups] = pointers;
  if (id === null || words === null || of === null || groups === null || of === undefined || groups === undefined) return null;
  taken.add(id);
  return { id, words, of, groups };
}

/** A manifest's `groupings`, checked; they need `window` that says `start`, since only window code keeps the data they read, and only code loaded as the window starts hears a session started on one of its groups. */
export function checkGroupings(raw: unknown, window: { start: boolean } | null, said: Said): SessionGroupingManifest[] {
  if (raw === undefined) return [];
  if (window === null) said.problems.push('groupings needs window: only window code keeps the data a grouping reads.');
  else if (!window.start) said.problems.push('groupings needs window to say "start": only code loaded as the window starts hears a session started on one of its groups, to file it there.');
  const taken = new Set<string>();
  return checkList(raw, 'groupings', said, (entry, at) => checkGrouping(entry, at, taken, said));
}

/** Plugin `plugin`'s grouping as the app reads it. */
export const sessionGroupingOf = (plugin: string, grouping: SessionGroupingManifest): SessionGrouping => ({ name: fullName(plugin, grouping.id), plugin, words: grouping.words, of: grouping.of, groups: grouping.groups });

/** The groupings of the plugins in force, given by whatever starts a process; none until then. */
let registered: readonly SessionGrouping[] = [];

/** The groupings, from now on, each a text field of the query by its full name; a second call replaces the first. */
export function registerSessionGroupings(groupings: readonly SessionGrouping[]): void {
  registered = groupings;
}

/** The groupings given last. */
export const sessionGroupings = (): readonly SessionGrouping[] => registered;

/** What a session's group is told by: the grouping's groups in order and each session's group id, as the app's own groups are held. */
export interface Grouped {
  groups: SessionGroup[];
  groupOf: Record<string, string>;
}

/**
 * The groups and each session's group as `grouping` reads them from its plugin's own data and parts: only a group with a text id, a name and a project counts, the first of an id, and only a session naming one of them.
 */
export function groupedBy(grouping: SessionGrouping, own: unknown, parts: ReadonlyMap<string, unknown> | undefined): Grouped {
  const listed = atPointer(own, grouping.groups);
  const seen = new Set<string>();
  const groups: SessionGroup[] = [];
  for (const entry of Array.isArray(listed) ? listed : []) {
    if (!isObject(entry) || typeof entry.id !== 'string' || typeof entry.name !== 'string' || typeof entry.project !== 'string' || entry.id === '' || seen.has(entry.id)) continue;
    seen.add(entry.id);
    groups.push({ id: entry.id, name: entry.name, repoRoot: entry.project });
  }
  const groupOf: Record<string, string> = {};
  for (const [session, part] of parts ?? []) {
    const id = atPointer(part, grouping.of);
    if (typeof id === 'string' && seen.has(id)) groupOf[session] = id;
  }
  return { groups, groupOf };
}
