import { ID_PATTERN } from '../panels';

/**
 * `sessionActions` IN THE SETTINGS: how you reshape a session's actions, their places in your order, places of your own, items moved, reordered and hidden.
 * Only its shape is checked here: which items there are is the window's to say, since a plugin's window code adds them, so a name that matches nothing costs only itself there.
 */

/** A place as the setting gives it: a place the app has, or one of yours, the items it names moved into it in that order, `*` for its own other items, and whether a rule goes above it. */
export interface SessionActionPlaceSetting {
  id: string;
  items?: string[];
  rule?: boolean;
}

export interface SessionActionsSetting {
  /** The places in your order; a place the app has that it leaves out comes after them. */
  places?: SessionActionPlaceSetting[];
  /** The items taken out, by their names. */
  hidden?: string[];
}

/** What a place's `items` writes for the place's own items it does not name, in their default order. */
export const REST = '*';

const isObject = (json: unknown): json is Record<string, unknown> => typeof json === 'object' && json !== null && !Array.isArray(json);
const texts = (json: unknown): json is string[] => Array.isArray(json) && json.every((each) => typeof each === 'string' && each !== '');

const PLACE_FIELDS = ['id', 'items', 'rule'];

/** Why `value` cannot be `sessionActions`, null when it can. */
export function sessionActionsProblem(value: unknown): string | null {
  if (!isObject(value)) return 'It has to be an object, such as { "places": [{ "id": "open" }, { "id": "mine", "items": ["fork"] }], "hidden": ["scheduled"] }.';
  const other = Object.keys(value).find((key) => key !== 'places' && key !== 'hidden');
  if (other !== undefined) return `"${other}" is not a field of it: it takes "places" and "hidden".`;
  if (value.hidden !== undefined && !texts(value.hidden)) return '"hidden" has to be a list of item names, such as ["scheduled"].';
  if (value.places === undefined) return null;
  if (!Array.isArray(value.places)) return '"places" has to be a list of places, such as [{ "id": "open" }].';
  const seen = new Set<string>();
  for (const [at, place] of value.places.entries()) {
    if (!isObject(place)) return `"places" entry ${at + 1} has to be an object, such as { "id": "open" }.`;
    const field = Object.keys(place).find((key) => !PLACE_FIELDS.includes(key));
    if (field !== undefined) return `"places" entry ${at + 1}: "${field}" is not a field of a place: it takes "id", "items" and "rule".`;
    if (typeof place.id !== 'string' || !ID_PATTERN.test(place.id)) return `"places" entry ${at + 1} needs an "id" of lowercase letters, digits, hyphens and underscores, such as "mine".`;
    if (seen.has(place.id)) return `"places" names "${place.id}" more than once.`;
    seen.add(place.id);
    if (place.items !== undefined && !texts(place.items)) return `"places" entry "${place.id}": "items" has to be a list of item names, "*" for its other items.`;
    if (place.rule !== undefined && typeof place.rule !== 'boolean') return `"places" entry "${place.id}": "rule" has to be true or false.`;
  }
  return null;
}
