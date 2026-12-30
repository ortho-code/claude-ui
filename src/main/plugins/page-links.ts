import type { KindPage } from '@ortho-code/claude-ui-plugin-kit';
import type { PluginLinks } from '../../shared/plugins/stored-link';

/** What a stored link that opens a page names of it: the file it is shown from, and when the link was given; and the hosts its kind declares the page may load from. */
export interface LinkPage {
  source: string;
  at: string;
  hosts: KindPage;
}

/** The hosts of a kind that declares none. */
const NO_HOSTS: KindPage = { scripts: [], styles: [], fonts: [] };

/** The page at `url` as a link of session `session` opens it, of whichever plugin printed it first, with the hosts its link's kind declares, whichever plugin declares that kind; undefined where no link of the session does. */
export function linkPageOf(reports: readonly PluginLinks[], session: string, url: string): LinkPage | undefined {
  for (const report of reports) {
    for (const link of report.sessions[session] ?? []) {
      if (!('url' in link.opens) || link.opens.url !== url || !link.opens.page) continue;
      const kind = reports.flatMap((each) => each.kinds).find((each) => each.id === link.kind);
      return { source: link.opens.page.source, at: link.opens.page.at, hosts: kind?.page ?? NO_HOSTS };
    }
  }
  return undefined;
}

/** The files the links of session `session` open, or show their page from, each once. */
export function linkFilesOf(reports: readonly PluginLinks[], session: string): string[] {
  const files = reports.flatMap((report) => (report.sessions[session] ?? []).flatMap(({ opens }) => ('file' in opens ? [opens.file] : opens.page ? [opens.page.source] : [])));
  return [...new Set(files)];
}
