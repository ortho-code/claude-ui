// What a plugin's window code and main code hand each other, carried between the page and the checks' own process as the app's ports carry it: Playwright carries what JSON does, and dates, bytes and the like, but makes an empty object of a map, of a set and of what it does not know.

const MAP = '__carriedMap';
const SET = '__carriedSet';

/** What Playwright carries as it is, by the name `Object.prototype.toString` gives it. */
const CARRIED = /^\[object (?:Date|Error|RegExp|BigInt|Boolean|Null|Number|String|Undefined|\w+Array)\]$/;

/** `value` as Playwright carries it, a map and a set as their contents; it throws for what Playwright would lose, such as a file. */
export function packed(value: unknown, seen = new Map<unknown, unknown>()): unknown {
  if (seen.has(value)) return seen.get(value);
  if (value instanceof Map) return { [MAP]: [...(value as Map<unknown, unknown>)].map((entry) => packed(entry, seen)) };
  if (value instanceof Set) return { [SET]: [...(value as Set<unknown>)].map((entry) => packed(entry, seen)) };
  return withEach(value, seen, packed, (kind) => {
    if (!CARRIED.test(kind)) throw new Error(`the window checks do not carry ${kind} between a plugin's window code and its main code`);
  });
}

/** What `packed` packed. */
export function unpacked(value: unknown, seen = new Map<unknown, unknown>()): unknown {
  if (seen.has(value)) return seen.get(value);
  if (typeof value === 'object' && value !== null) {
    if (MAP in value) return new Map((value[MAP] as unknown[]).map((entry) => unpacked(entry, seen) as [unknown, unknown]));
    if (SET in value) return new Set((value[SET] as unknown[]).map((entry) => unpacked(entry, seen)));
  }
  return withEach(value, seen, unpacked, () => undefined);
}

/** A copy of `value`, a list or an object, with each part as `change` makes it, one that holds itself too; anything else as it is, `other` told its kind. */
function withEach(value: unknown, seen: Map<unknown, unknown>, change: (part: unknown, seen: Map<unknown, unknown>) => unknown, other: (kind: string) => void): unknown {
  if (Array.isArray(value)) {
    const list: unknown[] = [];
    seen.set(value, list);
    for (const part of value) list.push(change(part, seen));
    return list;
  }
  const kind = Object.prototype.toString.call(value);
  if (kind !== '[object Object]') {
    other(kind);
    return value;
  }
  const object: Record<string, unknown> = {};
  seen.set(value, object);
  for (const [name, part] of Object.entries(value as object)) object[name] = change(part, seen);
  return object;
}
