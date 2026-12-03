import type { LinkKind } from '../links/link';
import type { KindManifest } from './contract';

/** A plugin's kind of link as every process knows it, from its manifest: its `has:` words and whether Ready to finish asks its links to be settled; no query fields of its own, and no free words. */
export function pluginKind(kind: KindManifest): LinkKind {
  return {
    id: kind.id,
    has: kind.has === null ? null : { words: kind.has },
    ...(kind.settles === null ? {} : { settles: kind.settles }),
    fields: [],
  };
}
