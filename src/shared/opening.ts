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
