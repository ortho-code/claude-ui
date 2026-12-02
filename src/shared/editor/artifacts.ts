/** The address scheme an artifact's page is served under to the Editor's frame, which only the app's windows load. */
export const ARTIFACT_SCHEME = 'claude-ui-artifact';

/** What main answers when the Editor asks for an artifact's page. */
export interface ArtifactFrame {
  /** The address the frame loads the page from, which changes when the file does; null where there is none to load. */
  src: string | null;
  /** The file it was published from is no longer on disk. */
  gone: boolean;
  /** The file was changed after it was published, so the page may differ from the one on claude.ai. */
  changed: boolean;
  /** The session's transcript records publishing it; false leaves the other fields false too. */
  published: boolean;
}
