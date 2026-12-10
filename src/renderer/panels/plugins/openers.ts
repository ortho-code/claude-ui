import type { Openable } from '../../../shared/opening';

/**
 * THE OPENERS: what opens each kind of thing pressed anywhere in the window, a file, a link's page or a web address, so a surface that names one opens it without knowing who shows it.
 * One opener a kind; a registration hands back what takes it away again.
 */

type Opener<K extends Openable['kind']> = (thing: Extract<Openable, { kind: K }>) => void;

const openers = new Map<Openable['kind'], (thing: Openable) => void>();

/** Open things of `kind` with `opener` from now on, until the function it answers is called. */
export function registerOpener<K extends Openable['kind']>(kind: K, opener: Opener<K>): () => void {
  const held = (thing: Openable): void => opener(thing as Extract<Openable, { kind: K }>);
  openers.set(kind, held);
  return () => {
    if (openers.get(kind) === held) openers.delete(kind);
  };
}

/** Open `thing` with the opener of its kind. */
export function open(thing: Openable): void {
  openers.get(thing.kind)?.(thing);
}
