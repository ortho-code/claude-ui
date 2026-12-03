import type { LinkKind } from './link';

/**
 * The kinds of link the app knows, given once by whatever starts a process (src/kinds/index.ts), in the order the query's help lists them.
 * The app's own code reads them from here and never imports a kind.
 */
let registered: readonly LinkKind[] | null = null;

/** The kinds of link, from now on; a second call replaces the first. */
export function registerKinds(kinds: readonly LinkKind[]): void {
  const ids = new Set(kinds.map((kind) => kind.id));
  if (ids.size !== kinds.length) throw new Error(`Two kinds of link share an id: ${kinds.map((kind) => kind.id).join(', ')}`);
  registered = kinds;
}

/** The kinds of link given at start-up; throws while `registerKinds` was never called, since an empty answer would read as a list without links rather than a start-up that forgot them. */
export function linkKinds(): readonly LinkKind[] {
  if (registered === null) throw new Error('No kinds of link were registered: the process has to call registerKinds before anything reads them.');
  return registered;
}
