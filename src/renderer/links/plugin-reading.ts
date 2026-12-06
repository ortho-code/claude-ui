import { fileOfLink, type Link, type LinkOpens } from '../../shared/links/link';
import type { KindManifest, KnownLink } from '../../shared/plugins/contract';
import { NOTHING_KNOWN, type KnownOfKind } from '../../shared/plugins/known';
import type { PluginLinks, StoredLink } from '../../shared/plugins/stored-link';
import { ICONS } from '../../shared/helpers/icons';
import { strokeIcon } from '../ui/svg';
import type { LinkReading } from './reading';

/**
 * The plugins' links as the window reads them: kind → session id → its links, each with what is known of it laid over it; what is known of each kind's links; and each session's links of every plugin as one text, what is known of them and why it cannot be told included, which tells a row whether they changed.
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
 * A stored link as the window draws it, with what is known of it in place of what the session's link says.
 * While the plugin telling of it cannot tell (`problem`), only the label it last gave stays, as a name does not go stale the way a state does.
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

/** What one plugin last printed of a key, and why it cannot tell now. */
interface Told {
  link: KnownLink;
  problem: string | null;
}

/** What is known of each kind's keys, from the first plugin, in the plugins' order, to tell of each: main keeps a second from telling of a key at all, so this only settles the order. */
function toldByKind(reports: readonly PluginLinks[]): Map<string, Map<string, Told>> {
  const told = new Map<string, Map<string, Told>>();
  for (const report of reports) {
    for (const [kind, byKey] of Object.entries(report.known)) {
      const keys = told.get(kind) ?? new Map<string, Told>();
      told.set(kind, keys);
      for (const [key, link] of Object.entries(byKey)) if (!keys.has(key)) keys.set(key, { link, problem: report.problem });
    }
  }
  return told;
}

/** What a query reads of a kind's keys: what was told of each, nothing while the plugin that told it cannot tell. */
function knownNowOf(keys: ReadonlyMap<string, Told> | undefined): KnownOfKind {
  return {
    known: (key) => {
      const each = keys?.get(key);
      return each?.problem === null ? each.link : undefined;
    },
  };
}

/**
 * The plugins' links as main told of them, indexed for reading.
 * A session's line is its links of every plugin, in the plugins' order, each with what is known of it and why that cannot be told.
 */
export function indexPluginLinks(reports: readonly PluginLinks[]): PluginLinkIndex {
  const byKind = new Map<string, Map<string, Link[]>>();
  const told = toldByKind(reports);
  const known = new Map(reports.flatMap((report) => report.kinds).map((kind) => [kind.id, knownNowOf(told.get(kind.id))]));
  const bySession = new Map<string, unknown[]>();
  for (const report of reports) {
    for (const [session, links] of Object.entries(report.sessions)) {
      const said = links.map((stored) => ({ stored, told: told.get(stored.kind)?.get(stored.key) ?? null }));
      bySession.set(session, [...(bySession.get(session) ?? []), said]);
      for (const { stored, told: each } of said) {
        const link = linkOf(stored, session, each?.link, each?.problem ?? null);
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
