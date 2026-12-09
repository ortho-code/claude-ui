/** Where in a file a link lands: a line, or a markdown heading by its GitHub-style anchor. */
export type Spot = { line: number } | { heading: string };

/** A page a link of session `session` opens, as the link names it (`opens.editor`), shown from a file on disk. */
export interface PageRef {
  kind: 'page';
  session: string;
  url: string;
  title: string;
  seq: number | null;
  /** The absolute path of the file it is shown from. */
  source: string;
}

/**
 * What the app opens when one is pressed anywhere: a file by its absolute path, a preview unless `keep`, with `spot` brought into sight, for `session`, or the session on show where it is null; a link's page; or a web address.
 * Whoever opens each kind is the opener registered for it.
 */
export type Openable = { kind: 'file'; path: string; keep: boolean; spot: Spot | null; session: string | null } | PageRef | { kind: 'url'; url: string };
