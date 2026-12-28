import type { Link } from '../../shared/links/link';
import type { FactValue } from '../../shared/plugins/contract';
import { categoryOf } from '../../shared/status/needs-you';
import type { ClosedHow, SetAside, NeedsYou, ReasonLink } from '../../shared/types';
import { SET_ASIDE } from '../../shared/plugins/set-aside';
import { sessionLabel } from '../rules/sessions';
import { rankedReasons } from '../status/shown';
import { store, type AppState, type View } from '../state/app';
import { mutedNeedsYou, sessionAsks, sessionRank, sessionRunning, strengthNow, switcherPool, runWith } from '../state/views';
import { shownGroups } from '../state/structure';

/**
 * THE SESSIONS SNAPSHOT: the sessions the app has, as a list panel's script is given them in a file of its run's own (`CLAUDE_UI_SESSIONS`), so it can choose its rows from them; the live values keep the rows it chose current between runs.
 * Data and not words: what a reason or a status is called is the type's to say, since the app's own wording is its tooltips' (decided 2026-11-02).
 * Built per run from the store, which alone holds every part of it together, and compared whole by a panel that watches sessions (`PanelRuns`), so a field that changes on every message, such as when the session was last active, stays out until a type asks for it.
 * Its shape is the one the `page` kind's API would serve, so it is not thrown away when that comes.
 */

/** A session's status as the snapshot gives it: what its claude last reported; a session claude-ui did not start reports nothing, and is null rather than guessed. */
export type SnapshotStatus = 'busy' | 'ready' | 'background' | 'waiting' | 'closed';

const STATUSES: ReadonlySet<string> = new Set<SnapshotStatus>(['busy', 'ready', 'background', 'waiting', 'closed']);

/**
 * One reason a session needs you, as the file gives it: its type, the category that type belongs to, null for a type the app has no category for, and when it was marked; a link's change names its link, `{ kind, key }`, and a session that was running when the app closed how it closed.
 * Claude asking or ready is not here: `status` and `read` say it.
 */
export interface SnapshotReason {
  type: NeedsYou['type'];
  category: string | null;
  at: number;
  link?: ReasonLink;
  how?: ClosedHow;
}

export interface SnapshotSession {
  id: string;
  /** What the app calls it everywhere, as a live value's `title` says it. */
  title: string;
  /** Its project, by repo root. */
  project: string;
  group: { id: string; name: string } | null;
  status: SnapshotStatus | null;
  /** Its dot was marked read. */
  read: boolean;
  /** It asks for you now, by the rule its dot and the switcher's count follow (`sessionAsks`). */
  asks: boolean;
  /** A tab holds it with its claude running, whatever claude last reported (`sessionRunning`). */
  running: boolean;
  /**
   * Where its claude's status and its reasons put its dot in the strength order (`shownState`, without a tab's `stopping`), lower first, read or not, so a panel sorts as the app does rather than keeping a copy of the order (decided 2026-11-17).
   * No status ranks as `closed`; a status the order does not name, with no reason over it, is null.
   * The numbers only order: they move whenever the order does.
   */
  rank: number | null;
  /** A plugin's hold holds back its needs-you reasons, such as its set-aside mark's (`mutedNeedsYou`). */
  muted: boolean;
  /** Why it is marked as needing you, every reason, strongest first, as the app ranks them (`rankedReasons`); empty when it is not. */
  needsYou: readonly SnapshotReason[];
  /**
   * Until when it is set aside, null for whenever; null when it is not set aside: read from the part the set-aside plugin keeps beside it while that plugin is in force (decision 0394).
   * Kept for the list contract's version 1, until its next.
   */
  setAside: SetAside | null;
  /** Its links of the plugins' kinds, kind by kind, in the order the plugins tell of them, as its rows draw them. */
  links: SnapshotLink[];
}

/** A session's set-aside mark as the sessions file gives it, from the part the set-aside plugin keeps: its day, null for whenever, and since when; null for none. */
function setAsideOf(part: unknown): SetAside | null {
  if (typeof part !== 'object' || part === null) return null;
  const { due, at } = part as Record<string, unknown>;
  return (due === null || typeof due === 'number') && typeof at === 'number' ? { due, at } : null;
}

/**
 * A link a session has, as the file gives it: its kind and key, its label, where it goes, the session's role on it, whether it is settled, and what its plugin last told of it, by field, each value as told.
 * While its plugin cannot tell, `facts` is empty and `role` and `settled` are what the session's own link says.
 */
export interface SnapshotLink {
  kind: string;
  key: string;
  label: string;
  opens: { url: string } | { file: string; line: number | null };
  role: string | null;
  settled: boolean | null;
  facts: Record<string, string[]>;
}

const factText = (value: FactValue): string => (typeof value === 'string' ? value : value.value);

function snapshotLink(link: Link, facts: Readonly<Record<string, readonly FactValue[]>> | undefined): SnapshotLink {
  const opens = 'file' in link.opens ? { file: link.opens.file, line: link.opens.line } : { url: link.opens.url };
  return {
    kind: link.kind,
    key: link.key,
    label: link.label,
    opens,
    role: link.role,
    settled: link.state?.settled ?? null,
    facts: Object.fromEntries(Object.entries(facts ?? {}).map(([field, values]) => [field, values.map(factText)])),
  };
}

/** Every field of a session in the file, each once: a record, so a field added to `SnapshotSession` cannot be left out of the list docs/panel-types.md is held to. */
const FIELDS: Record<keyof SnapshotSession, true> = { id: true, title: true, project: true, group: true, status: true, read: true, asks: true, running: true, rank: true, muted: true, needsYou: true, setAside: true, links: true };
export const SNAPSHOT_FIELDS = Object.keys(FIELDS);

export interface SessionsSnapshot {
  version: 1;
  sessions: SnapshotSession[];
}

/** The slices the snapshot is made of: what a panel that watches sessions is told about. */
export const SNAPSHOT_SLICES = ['sessions', 'sessionRuns', 'finished', 'pendingDeletes', 'statuses', 'acked', 'needsYou', 'needsYouTypes', 'pluginSessionData', 'pluginHolds', 'pluginData', 'pluginGroupings', 'pluginNestings', 'pluginLinks', 'settings'] as const satisfies readonly (keyof AppState)[];

/** Why session `id` is marked as needing you, every reason, strongest first, each with its category. */
export const reasonsOf = (id: string, view: View<'needsYou' | 'needsYouTypes' | 'settings'>): SnapshotReason[] =>
  rankedReasons(view.needsYou.get(id) ?? [], strengthNow(view)).map((reason) => ({ ...reason, category: categoryOf(view.needsYouTypes, reason.type) }));

/** Session `id`'s links of the plugins' kinds, kind by kind, in the order the plugins tell of them. */
export const snapshotLinks = (id: string, view: View<'pluginLinks'>): SnapshotLink[] =>
  [...view.pluginLinks.byKind].flatMap(([kind, bySession]) => (bySession.get(id) ?? []).map((link) => snapshotLink(link, view.pluginLinks.known.get(kind)?.known(link.key)?.facts)));

/** Every session not finished, as the switcher counts them, each once, by id, so the same sessions in a new order are the same snapshot. */
function sessionsSnapshot(view: View<(typeof SNAPSHOT_SLICES)[number]> = store.get()): SessionsSnapshot {
  const shown = shownGroups(view);
  const groups = new Map(shown.groups.map((group) => [group.id, group]));
  const muted = mutedNeedsYou(view);
  // Two tabs can hold one session the listing does not have yet, and the pool has it once for each.
  const pool = [...new Map(switcherPool(view).map((session) => [session.id, session])).values()];
  const sessions = pool
    .map((listed): SnapshotSession => {
      const { id } = listed;
      // A tab holds the newer copy, as a live value reads it.
      const session = runWith(id, view)?.session ?? listed;
      const group = groups.get(shown.groupOf[id] ?? '');
      const status = view.statuses.get(id);
      return {
        id,
        title: sessionLabel(session),
        project: session.repoRoot,
        group: group ? { id: group.id, name: group.name } : null,
        status: status !== undefined && STATUSES.has(status) ? (status as SnapshotStatus) : null,
        read: view.acked.has(id),
        asks: sessionAsks(id, view),
        running: sessionRunning(id, view),
        rank: sessionRank(id, view),
        muted: muted.has(id),
        needsYou: reasonsOf(id, view),
        setAside: setAsideOf(view.pluginSessionData.get(SET_ASIDE)?.get(id)),
        links: snapshotLinks(id, view),
      };
    })
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { version: 1, sessions };
}

/** The snapshot as its file holds it. */
export function snapshotText(): string {
  return JSON.stringify(sessionsSnapshot());
}
