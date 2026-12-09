/** Panel types the app no longer has, by what took each one's place: a layout entry naming one is still read for one release, placing nothing, and the window says why. */
const GONE: Readonly<Record<string, string>> = {
  editor: 'the Editor no longer docks: it opens over the terminal area, fills the window from its Full screen button, or moves to a window of its own',
};

/** What the window says of a layout entry naming a type the app no longer has; null for any other entry. */
export function goneTypeNote(entry: Readonly<Record<string, unknown>>): string | null {
  const { type, id } = entry;
  if (typeof type !== 'string' || !Object.hasOwn(GONE, type)) return null;
  const named = typeof id === 'string' ? `${id} names` : 'An entry names';
  return `${named} type "${type}", which places nothing now: ${GONE[type]!}; take the entry out of the layout.`;
}
