import { fileOfLink, type Link, type LinkOpens } from '../../shared/links/link';
import type { KindManifest } from '../../shared/plugins/contract';
import type { PluginLinks, StoredLink } from '../../shared/plugins/stored-link';
import { ICONS } from '../../shared/helpers/icons';
import { strokeIcon } from '../ui/svg';
import type { LinkReading } from './reading';

/** The plugins' links as the window reads them: kind → session id → its links; and each session's links of every plugin as one text, which tells a row whether they changed. */
export interface PluginLinkIndex {
  byKind: ReadonlyMap<string, ReadonlyMap<string, readonly Link[]>>;
  lines: ReadonlyMap<string, string>;
}

export const NO_PLUGIN_LINKS: PluginLinkIndex = { byKind: new Map(), lines: new Map() };

/** The marks' icon size, as the app's own link marks draw theirs. */
const MARK_ICON_SIZE = 11;

/** Where a stored link goes, as the window opens it: a page opening in the Editor names the session it belongs to. */
function opensOf(opens: StoredLink['opens'], session: string): LinkOpens {
  if ('file' in opens) return { file: opens.file, line: opens.line ?? null };
  if (opens.editor === undefined) return { url: opens.url };
  return { url: opens.url, editor: { kind: 'artifact', session, url: opens.url, title: opens.editor.title, seq: opens.editor.seq, source: opens.editor.source } };
}

/** A stored link as the window draws it. */
function linkOf(stored: StoredLink, session: string): Link {
  return {
    kind: stored.kind,
    key: stored.key,
    label: stored.label,
    details: stored.details,
    muted: stored.muted,
    opens: opensOf(stored.opens, session),
    role: stored.role,
    state: stored.settled === null ? null : { settled: stored.settled },
  };
}

/**
 * The plugins' links as main told of them, indexed for reading.
 * A session's line is its links of every plugin, in the plugins' order.
 */
export function indexPluginLinks(reports: readonly PluginLinks[]): PluginLinkIndex {
  const byKind = new Map<string, Map<string, Link[]>>();
  const bySession = new Map<string, StoredLink[][]>();
  for (const report of reports) {
    for (const [session, links] of Object.entries(report.sessions)) {
      bySession.set(session, [...(bySession.get(session) ?? []), [...links]]);
      for (const stored of links) {
        const link = linkOf(stored, session);
        const sessions = byKind.get(link.kind) ?? new Map<string, Link[]>();
        byKind.set(link.kind, sessions);
        sessions.set(session, [...(sessions.get(session) ?? []), link]);
      }
    }
  }
  const lines = new Map([...bySession].map(([session, links]) => [session, JSON.stringify(links)]));
  return { byKind, lines };
}

/** A link quieter where the file it opens, or shows its page from, was gone when the list was last read, as the plugin's own `muted` makes it. */
function withGone(link: Link, gone: readonly string[]): Link {
  const file = fileOfLink(link.opens);
  return !link.muted && file !== null && gone.includes(file) ? { ...link, muted: true } : link;
}

/** A plugin's kind of link as the window reads and draws it, from its manifest: its links from the store, a mark counting them, no ink of its own. */
export function pluginReading(kind: KindManifest): LinkReading {
  return {
    kind: kind.id,
    read: (session, view) => (view.pluginLinks.byKind.get(kind.id)?.get(session.id) ?? []).map((link) => withGone(link, session.goneFiles)),
    drawing: {
      className: `${kind.id}-badge`,
      icon: strokeIcon(MARK_ICON_SIZE, ICONS[kind.icon]),
      one: kind.one,
      many: kind.many,
      how: kind.how,
      menu: kind.menu,
      ...(kind.pill === null ? {} : { pill: kind.pill }),
      inTooltip: kind.inTooltip,
    },
  };
}
