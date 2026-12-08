import type { Link, LinkOpens } from '../../shared/links/link';
import type { KnownLink } from '../../shared/plugins/contract';
import type { KnownOfKind } from '../../shared/plugins/known';
import type { PluginLinks, StoredLink } from '../../shared/plugins/stored-link';

/**
 * The plugins' links as the window reads them: kind → session id → its links, each with what is known of it laid over it; what is known of each kind's links; and each session's links of every plugin as one text, what is known of them and why it cannot be told included, which tells a row whether they changed.
 * Pure, and kept apart from the window's drawing of the links (plugin-reading.ts), since the store holds it from its first line.
 */
export interface PluginLinkIndex {
  byKind: ReadonlyMap<string, ReadonlyMap<string, readonly Link[]>>;
  known: ReadonlyMap<string, KnownOfKind>;
  /** Why what is known of a kind's links cannot be told now, as the first plugin telling of it that cannot tell says, by kind. */
  problems: ReadonlyMap<string, string>;
  lines: ReadonlyMap<string, string>;
}

export const NO_PLUGIN_LINKS: PluginLinkIndex = { byKind: new Map(), known: new Map(), problems: new Map(), lines: new Map() };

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
  // Its state is known while its plugin knows the link, which the needs-you types read it by, whether or not it says the link is settled.
  const state = known !== undefined || settled !== null ? { settled } : null;
  return {
    kind: stored.kind,
    key: stored.key,
    label: last?.label ?? stored.label,
    // A line with a moment or the standing's place is written only where the link is drawn (`pluginReading`), which knows the person's language and the needs-you types.
    details: known?.details?.filter((line): line is string => typeof line === 'string') ?? stored.details,
    muted: stored.muted,
    opens: opensOf(stored.opens, session),
    role: known?.role === undefined ? stored.role : known.role,
    state,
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

/** What a query reads of a kind's keys: what was told of each; while the plugin that told it cannot tell, only the names it is found by, which do not go stale the way a state does. */
function knownNowOf(keys: ReadonlyMap<string, Told> | undefined): KnownOfKind {
  return {
    known: (key) => {
      const each = keys?.get(key);
      if (each === undefined) return undefined;
      if (each.problem === null) return each.link;
      return each.link.names === undefined ? undefined : { names: each.link.names };
    },
  };
}

/** The kinds a report's plugin tells of: those it declares, and those it prints links of or knows of. */
function kindsOf(report: PluginLinks): Set<string> {
  return new Set([...report.kinds.map((kind) => kind.id), ...Object.values(report.sessions).flatMap((links) => links.map((link) => link.kind)), ...Object.keys(report.known)]);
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
  const problems = new Map<string, string>();
  for (const report of reports) {
    if (report.problem !== null) for (const kind of kindsOf(report)) if (!problems.has(kind)) problems.set(kind, report.problem);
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
  return { byKind, known, problems, lines };
}
