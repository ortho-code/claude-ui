import { artifactName } from '../../shared/editor/refs';
import type { Link } from '../../shared/links/link';
import type { SessionSummary } from '../../shared/types';
import type { LinkReading } from '../../renderer/links/reading';
import { ARTIFACT } from './kind';

/** A session's artifacts as links, the one published last first, each opening in the Editor with its page as the way out; nothing to settle, so no state. */
export function artifactLinks(session: Pick<SessionSummary, 'id' | 'artifacts'>): Link[] {
  return session.artifacts.map((artifact) => ({
    kind: ARTIFACT,
    key: artifact.url,
    label: artifactName(artifact),
    opens: { url: artifact.url, editor: { kind: 'artifact', session: session.id, url: artifact.url, title: artifact.title, seq: artifact.seq, source: artifact.source } },
    role: null,
    state: null,
  }));
}

/** The artifacts a session published, as the window reads them: from the session alone. */
export const artifactReading: LinkReading = {
  kind: ARTIFACT,
  read: artifactLinks,
};
