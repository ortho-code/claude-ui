/** The address scheme a link's page is served under to the Editor's frame, which only the app's windows load. */
export const PAGE_SCHEME = 'claude-ui-page';

/** What main answers when the Editor asks for a link's page. */
export interface PageFrame {
  /** The address the frame loads the page from, which changes when the file does; null where there is none to load. */
  src: string | null;
  /** The file it is shown from is no longer on disk. */
  gone: boolean;
  /** The file was changed after its link was given, so the page may differ from the one at its address. */
  changed: boolean;
  /** A link of the session opens it in the Editor; false leaves the other fields false too. */
  linked: boolean;
}
