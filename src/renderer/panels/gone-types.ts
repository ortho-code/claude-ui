/** Panel types the app no longer has, by what took each one's place: a layout entry naming one is still read for one release, placing nothing, and the window says why. */
const GONE: Readonly<Record<string, string>> = {
  editor: 'the Editor no longer docks: it opens over the terminal area, fills the window from its Full screen button, or moves to a window of its own',
};

/** Panel types that moved into a plugin the app ships, by the name a layout gives them now: a layout entry naming the old one is read as the new for one release, and the window says to rename it. */
const MOVED: Readonly<Record<string, string>> = {
  explorer: 'claude-ui/explorer/explorer',
};

/** `entry` with a type that moved named by its new name, and what the window says of it; the entry as it is, and null, for any other. */
export function movedType(entry: Readonly<Record<string, unknown>>): { entry: Readonly<Record<string, unknown>>; note: string | null } {
  const { type, id } = entry;
  if (typeof type !== 'string' || !Object.hasOwn(MOVED, type)) return { entry, note: null };
  const named = typeof id === 'string' ? `${id} names` : 'An entry names';
  return { entry: { ...entry, type: MOVED[type] }, note: `${named} type "${type}", which is "${MOVED[type]!}" now, a plugin the app ships; it is read as that for this release, so rename it in the layout.` };
}

/** What the window says of a layout entry naming a type the app no longer has; null for any other entry. */
export function goneTypeNote(entry: Readonly<Record<string, unknown>>): string | null {
  const { type, id } = entry;
  if (typeof type !== 'string' || !Object.hasOwn(GONE, type)) return null;
  const named = typeof id === 'string' ? `${id} names` : 'An entry names';
  return `${named} type "${type}", which places nothing now: ${GONE[type]!}; take the entry out of the layout.`;
}
