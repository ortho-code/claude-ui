import type { ClaudeAsk, PrState, QueryFacts } from '../../shared/query/facts';
import type { FieldRegistry } from '../../shared/query/field';
import { coreFields } from '../../shared/query/fields';
import { prKey } from '../../shared/sessions/prs';
import type { NeedsYouRegistry } from '../../shared/status/needs-you';
import type { SessionPr } from '../../shared/types';
import type { PrStatusFacts } from '../rules/sectioned-view';
import { entityKey, sessionLabel, unstartableReason, worktreeMarkState } from '../rules/sessions';
import { approvalsIn, prRoleOf, prStatesOf } from '../status/pr-status';
import type { View } from './app';
import { projName, sessionAsks, sessionRank } from './views';

/** What a query's facts read of the store. */
export type QueryView = View<'tabs' | 'pinned' | 'finished' | 'statuses' | 'acked' | 'setAside' | 'kept' | 'notes' | 'groupState' | 'projectNames' | 'needsYou' | 'needsYouTypes' | 'prStatus' | 'prNames' | 'settings' | 'activeProject'>;

/**
 * What a section's note on GitHub's answer reads of the store (`prStatusNote`).
 * PR status is on until the settings are read, as it is by default; nothing has been asked by then, so a note says it is asking.
 */
export function prStatusFacts(view: View<'prStatus' | 'settings'>): PrStatusFacts {
  return { prStatus: view.prStatus, prStatusOn: view.settings?.prStatus.value ?? true };
}

/** Session key -> its group's name. */
function groupNameByKey({ groupState }: View<'groupState'>): Map<string, string> {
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
  const groups = groupNameByKey(view);
  const parents = new Set(view.groupState.parents);
  const approvals = approvalsIn(view.settings);
  const states = new Map<string, Set<PrState>>();
  const statesOf = (pr: SessionPr): Set<PrState> => {
    const key = prKey(pr);
    const known = states.get(key) ?? prStatesOf(pr, view.prStatus, approvals);
    states.set(key, known);
    return known;
  };
  return {
    now,
    current,
    pinned: (s) => view.pinned.has(entityKey(s)),
    tabbed: (s) => tabbed.has(entityKey(s)),
    running: (s) => running.has(entityKey(s)),
    finished: (s) => view.finished.has(entityKey(s)),
    status: (s) => view.statuses.get(entityKey(s)),
    setAside: (s) => view.setAside.get(entityKey(s)),
    kept: (s) => view.kept.get(entityKey(s)),
    note: (s) => view.notes.get(entityKey(s)),
    groupName: (s) => groups.get(entityKey(s)),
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
    prRole: (pr) => prRoleOf(pr, view.prStatus),
    prStates: statesOf,
    prTitle: (pr) => view.prNames.get(prKey(pr))?.title,
  };
}

let fields: { needsYou: NeedsYouRegistry; registry: FieldRegistry } | null = null;

/** Every field a query can name, made again only when the needs-you categories and types change. */
export function queryFields(view: View<'needsYouTypes'>): FieldRegistry {
  if (fields?.needsYou !== view.needsYouTypes) fields = { needsYou: view.needsYouTypes, registry: coreFields(view.needsYouTypes) };
  return fields.registry;
}
