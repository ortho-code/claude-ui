import type { KindPage } from '../../shared/plugins/contract';
import type { PluginLinks } from '../../shared/plugins/stored-link';

/** What a stored link that opens a page in the Editor names of it: the file it is shown from, and when the link was given; and the hosts its kind declares the page may load from. */
export interface EditorPage {
  source: string;
  at: string;
  hosts: KindPage;
}

/** The hosts of a kind that declares none. */
const NO_HOSTS: KindPage = { scripts: [], styles: [], fonts: [] };

/** The page at `url` as a link of session `session` opens it in the Editor, of whichever plugin printed it first, with the hosts its link's kind declares, whichever plugin declares that kind; undefined where no link of the session does. */
export function editorPageOf(reports: readonly PluginLinks[], session: string, url: string): EditorPage | undefined {
  for (const report of reports) {
    for (const link of report.sessions[session] ?? []) {
      if (!('url' in link.opens) || link.opens.url !== url || !link.opens.editor) continue;
      const kind = reports.flatMap((each) => each.kinds).find((each) => each.id === link.kind);
      return { source: link.opens.editor.source, at: link.opens.editor.at, hosts: kind?.page ?? NO_HOSTS };
    }
  }
  return undefined;
}

/** The files the links of session `session` open, or show their page from in the Editor, each once. */
export function linkFilesOf(reports: readonly PluginLinks[], session: string): string[] {
  const files = reports.flatMap((report) => (report.sessions[session] ?? []).flatMap(({ opens }) => ('file' in opens ? [opens.file] : opens.editor ? [opens.editor.source] : [])));
  return [...new Set(files)];
}
