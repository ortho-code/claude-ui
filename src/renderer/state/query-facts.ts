import type { Link, LinkKind } from '../../shared/links/link';
import { linkKinds } from '../../shared/links/registry';
import { sessionFields, type SessionField } from '../../shared/plugins/session-fields';
import type { ClaudeAsk, QueryFacts } from '../../shared/query/facts';
import type { FieldRegistry } from '../../shared/query/field';
import type { OutOfForce } from '../../shared/query/parse';
import { coreFields } from '../../shared/query/fields';
import type { NeedsYouRegistry } from '../../shared/status/needs-you';
import type { SessionSummary } from '../../shared/types';
import { linkReadings, type ReadingView } from '../links/reading';
import type { StateNote } from '../rules/sectioned-view';
import { entityKey, sessionLabel, unstartableReason, worktreeMarkState } from '../rules/sessions';
import type { View } from './app';
import { heldSessions, projName, sessionAsks, sessionRank } from './views';
import { groupsBy, type GroupingView } from './structure';
import { sessionGroupings, type SessionGrouping } from '../../shared/plugins/groupings';

/** What a query's facts read of the store. */
export type QueryView = View<'tabs' | 'finished' | 'statuses' | 'acked' | 'pluginSessionData' | 'pluginHolds' | 'groupState' | 'projectNames' | 'needsYou' | 'needsYouTypes' | 'pluginLinks' | 'settings' | 'activeProject'> & GroupingView;

/** Why a section reading a kind of link's state cannot answer, as that kind's reading says it from the store (`LinkReading.cannotAnswer`). */
export function stateNotes(view: ReadingView): StateNote {
  const readings = linkReadings();
  return (kind, offered) => readings.find((reading) => reading.kind === kind)?.cannotAnswer?.(offered, view) ?? null;
}

/** Session key -> the name of its group in `grouping`, a child in its parent's. */
function groupNameByKey(view: GroupingView, grouping: SessionGrouping): Map<string, string> {
  const groupState = groupsBy(view, grouping);
  const byId = new Map(groupState.groups.map((g) => [g.id, g.name]));
  const out = new Map<string, string>();
  for (const [key, id] of Object.entries(groupState.groupOf)) {
    const name = byId.get(id);
    if (name) out.set(key, name);
  }
  return out;
}

/** Claude's ask as its type: waiting, or ready, until the session is marked read. */
function claudeAskOf(status: string | undefined, read: boolean): ClaudeAsk | null {
  if (read) return null;
  if (status === 'waiting') return 'claude.asks';
  return status === 'ready' ? 'claude.ready' : null;
}

/**
 * The store's answers to a query's questions, as of `now`, `project:current` naming `current`, the switcher's project unless the asker shows another.
 * Built once per evaluation over every session, so the sets every session asks about are made once here rather than per session.
 */
export function queryFacts(view: QueryView, now = Date.now(), current: string | null = view.activeProject): QueryFacts {
  const tabbed = new Set(view.tabs.map((t) => entityKey(t.session)));
  const running = new Set(view.tabs.filter((t) => t.terminalId !== null).map((t) => entityKey(t.session)));
  // Each grouping's names worked out once per evaluation, as the first session asks of it.
  const groups = new Map<string, Map<string, string>>();
  const namesBy = (name: string): Map<string, string> | undefined => {
    if (!groups.has(name)) {
      const grouping = view.pluginGroupings.find((each) => each.name === name);
      if (grouping === undefined) return undefined;
      groups.set(name, groupNameByKey(view, grouping));
    }
    return groups.get(name);
  };
  const parents = new Set(view.groupState.parents);
  const readings = linkReadings();
  const links = new Map<SessionSummary, readonly Link[]>();
  const kindFacts = new Map<string, unknown>();
  return {
    now,
    current,
    tabbed: (s) => tabbed.has(entityKey(s)),
    running: (s) => running.has(entityKey(s)),
    finished: (s) => view.finished.has(entityKey(s)),
    status: (s) => view.statuses.get(entityKey(s)),
    held: (s) => heldSessions(view).has(entityKey(s)),
    sessionData: (plugin, s) => view.pluginSessionData.get(plugin)?.get(entityKey(s)),
    groupName: (s, grouping) => namesBy(grouping)?.get(entityKey(s)),
    parent: (s) => parents.has(entityKey(s)),
    child: (s) => entityKey(s) in view.groupState.parentOf,
    projectName: (s) => projName(s.repoRoot, view),
    label: sessionLabel,
    reasons: (s) => view.needsYou.get(entityKey(s)) ?? [],
    claudeAsks: (s) => claudeAskOf(view.statuses.get(entityKey(s)), view.acked.has(entityKey(s))),
    asking: (s) => sessionAsks(entityKey(s), view),
    rank: (s) => sessionRank(entityKey(s), view),
    worktree: (s) => worktreeMarkState(s) !== null,
    gone: (s) => unstartableReason(s) !== null,
    links: (s) => {
      const known = links.get(s) ?? readings.flatMap((reading) => reading.read(s, view));
      links.set(s, known);
      return known;
    },
    kindFacts: (kind) => {
      if (!kindFacts.has(kind)) kindFacts.set(kind, readings.find((reading) => reading.kind === kind)?.facts?.(view));
      return kindFacts.get(kind);
    },
  };
}

let fields: { needsYou: NeedsYouRegistry; kinds: readonly LinkKind[]; session: readonly SessionField[]; groupings: readonly SessionGrouping[]; out: OutOfForce; registry: FieldRegistry } | null = null;

/** No plugin out of force, before the settings say which are. */
const NONE_OUT: OutOfForce = [];

/** Every field a query can name, made again only when the needs-you categories and types change, or the kinds of link or the session fields, which a plugin can add, or which plugins are not in force. */
export function queryFields(view: View<'needsYouTypes' | 'settings'>): FieldRegistry {
  const kinds = linkKinds();
  const session = sessionFields();
  const groupings = sessionGroupings();
  const out = view.settings?.pluginsOut ?? NONE_OUT;
  if (fields?.needsYou !== view.needsYouTypes || fields.kinds !== kinds || fields.session !== session || fields.groupings !== groupings || fields.out !== out) fields = { needsYou: view.needsYouTypes, kinds, session, groupings, out, registry: coreFields(view.needsYouTypes, out) };
  return fields.registry;
}
