import type { PluginLinks } from '../../shared/plugins/stored-link';

/** What a stored link that opens a page in the Editor names of it: the file it was published from, and when. */
export interface EditorPage {
  source: string;
  at: string;
}

/** The page at `url` as a link of session `session` opens it in the Editor, of whichever plugin printed it first; undefined where no link of the session does. */
export function editorPageOf(reports: readonly PluginLinks[], session: string, url: string): EditorPage | undefined {
  for (const report of reports) {
    for (const link of report.sessions[session] ?? []) {
      if ('url' in link.opens && link.opens.url === url && link.opens.editor) return { source: link.opens.editor.source, at: link.opens.editor.at };
    }
  }
  return undefined;
}

/** The files the links of session `session` open in the Editor from, each once. */
export function editorSourcesOf(reports: readonly PluginLinks[], session: string): string[] {
  const sources = reports.flatMap((report) => (report.sessions[session] ?? []).flatMap((link) => ('url' in link.opens && link.opens.editor ? [link.opens.editor.source] : [])));
  return [...new Set(sources)];
}
