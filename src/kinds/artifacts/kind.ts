import type { LinkKind } from '../../shared/links/link';

/** The kind's id, which `has:artifact`, a section's `hides` and the row's mark name. */
export const ARTIFACT = 'artifact';

/** The pages a session published with claude's Artifact tool; nothing to settle, so they neither make a session ready to finish nor hold one back. */
export const artifacts: LinkKind = {
  id: ARTIFACT,
  has: { words: 'published an artifact' },
  fields: [],
};
