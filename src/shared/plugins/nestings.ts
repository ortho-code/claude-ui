import { fieldsOf, unknownFields } from '../helpers/fields';
import { SESSION_NESTING_FIELDS, type SessionNestingManifest } from './contract';
import { fullName } from './full-names';
import { checkList, isObject, ownId, requiredPointer, requiredText, type Said } from './manifest-fields';
import { atPointer } from './session-fields';

/**
 * A PLUGIN'S NESTING OF SESSIONS: sessions drawn under a head, one level deep, declared in its manifest over its parts, so the list draws it from the window's first draw, before any of the plugin's code loads.
 * A head's part says it is one (`true` where `head` points); a session under it names the head's id where `under` points.
 */

/** The nesting drawn unless the setting `nesting` names another: pieces of work, a parent and its children, which the app keeps itself until a plugin of its own declares them. */
export const APP_NESTING = 'claude-ui/parents/work';

/** A plugin's nesting as the app reads it: its full name, its plugin, its words, where its heads and each session's head are, and the word for a head. */
export interface SessionNesting {
  name: string;
  plugin: string;
  words: string;
  /** Where in a session's part it says it is a head, a JSON Pointer. */
  head: string;
  /** Where in a session's part the id of its head is, a JSON Pointer. */
  under: string;
  /** The word for a head, as the hub's tooltip names it: "<headName> of 3 sessions". */
  headName: string;
}

/** The sessions drawn under a head, in the list's own words: the heads, its parents, and each session's head, its parent. */
export interface Nested {
  parents: string[];
  parentOf: Record<string, string>;
}

/** One entry of `nestings`: null with each mistake said. */
function checkNesting(raw: unknown, at: string, taken: Set<string>, said: Said): SessionNestingManifest | null {
  if (!isObject(raw)) {
    said.problems.push(`${at} is not an object.`);
    return null;
  }
  const field = fieldsOf(raw, SESSION_NESTING_FIELDS);
  const id = ownId(field('id'), at, taken, 'nesting', said);
  const words = requiredText(field('words'), `${at}.words`, said);
  const headName = requiredText(field('headName'), `${at}.headName`, said);
  const head = requiredPointer(field('head'), `${at}.head`, '/parent', said);
  const under = requiredPointer(field('under'), `${at}.under`, '/parent', said);
  for (const other of unknownFields(raw, SESSION_NESTING_FIELDS)) said.notes.push(`${at}: ${other} is not a field this build reads; it is ignored.`);
  if (id === null || words === null || headName === null || head === null || under === null) return null;
  taken.add(id);
  return { id, words, head, under, headName };
}

/** A manifest's `nestings`, checked; they need `window`, since only window code keeps the parts they read. */
export function checkNestings(raw: unknown, hasWindow: boolean, said: Said): SessionNestingManifest[] {
  if (raw === undefined) return [];
  if (!hasWindow) said.problems.push('nestings needs window: only window code keeps the parts a nesting reads.');
  const taken = new Set<string>();
  return checkList(raw, 'nestings', said, (entry, at) => checkNesting(entry, at, taken, said));
}

/** Plugin `plugin`'s nesting as the app reads it. */
export const sessionNestingOf = (plugin: string, nesting: SessionNestingManifest): SessionNesting => ({ name: fullName(plugin, nesting.id), plugin, words: nesting.words, head: nesting.head, under: nesting.under, headName: nesting.headName });

/**
 * The heads and each session's head as `nesting` reads them from its plugin's parts, keeping only what holds together: a head is a session whose part says `true` there, and a session under one names a head, is no head itself and is not its own.
 */
export function nestedBy(nesting: SessionNesting, parts: ReadonlyMap<string, unknown> | undefined): Nested {
  const parents = [...(parts ?? [])].filter(([, part]) => atPointer(part, nesting.head) === true).map(([session]) => session);
  const heads = new Set(parents);
  const parentOf: Record<string, string> = {};
  for (const [session, part] of parts ?? []) {
    const head = atPointer(part, nesting.under);
    if (typeof head === 'string' && heads.has(head) && !heads.has(session)) parentOf[session] = head;
  }
  return { parents, parentOf };
}
