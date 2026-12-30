import { fieldsOf, unknownFields } from '../helpers/fields';
import { SESSION_FIELD_FIELDS, SESSION_FIELD_KINDS, type SessionFieldManifest } from '@ortho-code/claude-ui-plugin-kit';
import { fullName } from './full-names';
import { checkIcon, checkList, checkPill, FALLBACK_ICON, isObject, ownId, requiredText, type Said } from './manifest-fields';

/**
 * A PLUGIN'S FIELDS OF THE QUERY OVER ITS PART BESIDE EACH SESSION: declared in its manifest, so a view's query is checked by them before any of its code loads, and read by a pointer into the part, so they hold from the window's first draw.
 */

/** A session field of a plugin in force, by its full name. */
export interface SessionField extends Omit<SessionFieldManifest, 'id'> {
  /** `<vendor>/<name>/<id>`. */
  name: string;
  plugin: string;
}

/** The plugin's field `field` by its full name. */
export const sessionFieldOf = (plugin: string, field: SessionFieldManifest): SessionField => {
  const { id, ...rest } = field;
  return { ...rest, name: fullName(plugin, id), plugin };
};

/** One entry of `sessionFields`, checked: null with each mistake said. */
function checkSessionField(raw: unknown, at: string, taken: Set<string>, said: Said): SessionFieldManifest | null {
  if (!isObject(raw)) {
    said.problems.push(`${at} is not an object.`);
    return null;
  }
  const field = fieldsOf(raw, SESSION_FIELD_FIELDS);
  const id = ownId(field('id'), at, taken, 'session field', said);
  const kind = field('kind');
  const kindOk = (SESSION_FIELD_KINDS as readonly unknown[]).includes(kind);
  if (!kindOk) said.problems.push(`${at}.kind ${JSON.stringify(kind)} is not one this build has (it has ${SESSION_FIELD_KINDS.join(', ')}).`);
  const words = requiredText(field('words'), `${at}.words`, said);
  const from = field('from') ?? '';
  const fromOk = typeof from === 'string' && (from === '' || from.startsWith('/'));
  if (!fromOk) said.problems.push(`${at}.from ${JSON.stringify(from)} is not a JSON Pointer into the session's part, such as "/text", or "" for the whole part.`);
  const search = field('search') ?? false;
  if (typeof search !== 'boolean') said.problems.push(`${at}.search is not true or false.`);
  const pill = checkPill(field('pill'), at, said);
  // A pill writes `is:` or `has:` with the field's name, which a moment field has no value of.
  if (kind === 'moment' && pill !== null) said.problems.push(`${at}.pill is for an "is" or "has" field; a "moment" field has none.`);
  const icon = field('icon') === undefined ? FALLBACK_ICON : checkIcon(field('icon'), at, said);
  for (const other of unknownFields(raw, SESSION_FIELD_FIELDS)) said.notes.push(`${at}: ${other} is not a field this build reads; it is ignored.`);
  if (id === null || !kindOk || words === null || !fromOk || typeof search !== 'boolean' || (kind === 'moment' && pill !== null)) return null;
  taken.add(id);
  return { id, kind: kind as SessionFieldManifest['kind'], words, from, search, pill, icon };
}

/** A manifest's `sessionFields`, checked; it needs `window`, since only window code writes the parts they read. */
export function checkSessionFields(raw: unknown, hasWindow: boolean, said: Said): SessionFieldManifest[] {
  if (raw === undefined) return [];
  if (!hasWindow) said.problems.push('sessionFields needs window: only window code keeps the part beside each session they read.');
  const taken = new Set<string>();
  return checkList(raw, 'sessionFields', said, (entry, at) => checkSessionField(entry, at, taken, said));
}

/** What `pointer`, a JSON Pointer, names in `data`; undefined where it names nothing. */
export function atPointer(data: unknown, pointer: string): unknown {
  if (pointer === '') return data;
  let at: unknown = data;
  for (const step of pointer.slice(1).split('/').map((part) => part.replaceAll('~1', '/').replaceAll('~0', '~'))) {
    if (Array.isArray(at)) at = /^(0|[1-9]\d*)$/.test(step) ? at[Number(step)] : undefined;
    else if (isObject(at)) at = Object.hasOwn(at, step) ? at[step] : undefined;
    else return undefined;
  }
  return at;
}

/** A moment read by a session field of kind `moment`: milliseconds since the epoch, or a date and time ISO 8601 writes; undefined for anything else, a session that has none. */
export function momentAt(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value !== 'string') return undefined;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? undefined : parsed;
}

/** Whether a value read by a session field counts as there: anything but nothing, null, false and the empty text. */
export const isThere = (value: unknown): boolean => value !== undefined && value !== null && value !== false && value !== '';

/** The session fields of the plugins in force, given by whatever starts a process; none until then. */
let registered: readonly SessionField[] = [];

/** The session fields, from now on; a second call replaces the first. */
export function registerSessionFields(fields: readonly SessionField[]): void {
  registered = fields;
}

/** The session fields given last. */
export const sessionFields = (): readonly SessionField[] => registered;
