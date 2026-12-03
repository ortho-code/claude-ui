import { artifactName } from '../../shared/editor/refs';
import type { Link } from '../../shared/links/link';
import type { SessionSummary } from '../../shared/types';
import type { LinkReading } from '../../renderer/links/reading';
import { ARTIFACT_ICON } from '../../renderer/ui/svg';
import { ARTIFACT } from './kind';

/**
 * A session's artifacts as links, the one published last first, each by its title and version, opening in the Editor with its page as the way out; nothing to settle, so no state.
 * One whose source is gone reads quieter, and still opens in the Editor, which says so and offers the browser.
 */
export function artifactLinks(session: Pick<SessionSummary, 'id' | 'artifacts'>): Link[] {
  return session.artifacts.map((artifact) => ({
    kind: ARTIFACT,
    key: artifact.url,
    label: artifactName(artifact),
    details: [],
    muted: artifact.gone,
    opens: { url: artifact.url, editor: { kind: 'artifact', session: session.id, url: artifact.url, title: artifact.title, seq: artifact.seq, source: artifact.source } },
    role: null,
    state: null,
  }));
}

/** The artifacts a session published, as the window reads them, from the session alone, and draws them: a mark counting them. */
export const artifactReading: LinkReading = {
  kind: ARTIFACT,
  read: artifactLinks,
  drawing: {
    className: 'artifact-badge',
    icon: ARTIFACT_ICON,
    one: 'artifact',
    many: 'artifacts',
    how: 'published in this session',
    menu: 'Artifacts',
    pill: { words: 'Artifact', tooltip: 'Show only sessions that published an artifact' },
    inTooltip: false,
  },
};
