import type { SessionArtifact, SessionSummary } from '../../../../shared/types';
import { artifactName } from '../../../../shared/editor/refs';
import { openInEditor } from '../../../state/editor-tabs';
import { openMenu, type MenuItem } from '../../../ui/menu';
import { outsideIcon } from '../../../ui/svg';

/**
 * A SESSION'S ARTIFACTS, as its row's mark and its menu list them: each by its title and version, the one published last first, opening in the Editor on a press, and in the browser from the button at its end.
 * One whose source is gone reads quieter, and still opens in the Editor, which says so and offers the browser.
 */
export function artifactMenuItems(session: SessionSummary): MenuItem[] {
  return session.artifacts.map((artifact) => ({
    label: artifactName(artifact),
    ...(artifact.gone ? { muted: true } : {}),
    onSelect: () => openArtifact(session.id, artifact),
    trail: { icon: outsideIcon(14), label: 'Open in browser', onSelect: () => window.claudeUi.openExternal(artifact.url) },
  }));
}

/** List a session's artifacts under its mark. */
export function openArtifactsMenu(anchor: HTMLElement, session: SessionSummary): void {
  if (session.artifacts.length === 0) return;
  openMenu(anchor, artifactMenuItems(session));
}

/** Open an artifact of session `session` in the Editor, among the files of the tab on show, kept rather than a preview, since a press in a menu is a choice. */
function openArtifact(session: string, artifact: SessionArtifact): void {
  openInEditor({ kind: 'artifact', session, url: artifact.url, title: artifact.title, seq: artifact.seq, source: artifact.source }, true);
}
