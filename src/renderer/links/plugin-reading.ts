import { fileOfLink, type Link, type LinkOpens } from '../../shared/links/link';
import type { KindManifest, KnownLink } from '../../shared/plugins/contract';
import { NOTHING_KNOWN, type KnownOfKind } from '../../shared/plugins/known';
import type { PluginLinks, StoredLink } from '../../shared/plugins/stored-link';
import { ICONS } from '../../shared/helpers/icons';
import { strokeIcon } from '../ui/svg';
import type { LinkReading } from './reading';

/**
 * The plugins' links as the window reads them: kind → session id → its links, each with what its plugin knows of it laid over it; what each kind's plugin knows; and each session's links of every plugin as one text, what is known of them and why it cannot be told included, which tells a row whether they changed.
 */
export interface PluginLinkIndex {
  byKind: ReadonlyMap<string, ReadonlyMap<string, readonly Link[]>>;
  known: ReadonlyMap<string, KnownOfKind>;
  lines: ReadonlyMap<string, string>;
}

export const NO_PLUGIN_LINKS: PluginLinkIndex = { byKind: new Map(), known: new Map(), lines: new Map() };

/** The marks' icon size, as the app's own link marks draw theirs. */
const MARK_ICON_SIZE = 11;

/** Where a stored link goes, as the window opens it: a page opening in the Editor names the session it belongs to. */
function opensOf(opens: StoredLink['opens'], session: string): LinkOpens {
  if ('file' in opens) return { file: opens.file, line: opens.line ?? null };
  if (opens.editor === undefined) return { url: opens.url };
  return { url: opens.url, editor: { kind: 'artifact', session, url: opens.url, title: opens.editor.title, seq: opens.editor.seq, source: opens.editor.source } };
}

/**
 * A stored link as the window draws it, with what its plugin knows of it in place of what the session's link says.
 * While its plugin cannot tell (`problem`), only the label it last gave stays, as a name does not go stale the way a state does.
 */
function linkOf(stored: StoredLink, session: string, last: KnownLink | undefined, problem: string | null): Link {
  const known = problem === null ? last : undefined;
  const settled = known?.settled === undefined ? stored.settled : known.settled;
  return {
    kind: stored.kind,
    key: stored.key,
    label: last?.label ?? stored.label,
    details: known?.details ?? stored.details,
    muted: stored.muted,
    opens: opensOf(stored.opens, session),
    role: known?.role === undefined ? stored.role : known.role,
    state: settled === null ? null : { settled },
  };
}

/** What a report's plugin knows of its kinds' links. */
function knownOfReport(report: PluginLinks, kind: string): KnownOfKind {
  return { known: (key) => report.known[kind]?.[key], problem: report.problem };
}

/**
 * The plugins' links as main told of them, indexed for reading.
 * A session's line is its links of every plugin, in the plugins' order, each with what its plugin knows of it and why that cannot be told.
 */
export function indexPluginLinks(reports: readonly PluginLinks[]): PluginLinkIndex {
  const byKind = new Map<string, Map<string, Link[]>>();
  const known = new Map<string, KnownOfKind>();
  const bySession = new Map<string, unknown[]>();
  for (const report of reports) {
    for (const kind of report.kinds) known.set(kind.id, knownOfReport(report, kind.id));
    for (const [session, links] of Object.entries(report.sessions)) {
      const said = links.map((stored) => ({ stored, known: report.known[stored.kind]?.[stored.key] ?? null }));
      bySession.set(session, [...(bySession.get(session) ?? []), { problem: report.problem, links: said }]);
      for (const { stored, known: last } of said) {
        const link = linkOf(stored, session, last ?? undefined, report.problem);
        const sessions = byKind.get(link.kind) ?? new Map<string, Link[]>();
        byKind.set(link.kind, sessions);
        sessions.set(session, [...(sessions.get(session) ?? []), link]);
      }
    }
  }
  const lines = new Map([...bySession].map(([session, links]) => [session, JSON.stringify(links)]));
  return { byKind, known, lines };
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
    facts: (view) => view.pluginLinks.known.get(kind.id) ?? NOTHING_KNOWN,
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
