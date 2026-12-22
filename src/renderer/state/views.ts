import { DEFAULT_STRENGTH, expandedStrength } from '../../shared/status/looks';
import { shownGroups, type GroupingView } from './structure';
import { categoryOf, isLinkReason, type NeedsYouRegistry } from '../../shared/status/needs-you';
import { heldBack, type Hold } from '../../shared/status/session-marks';
import { pluginHoldsOf } from '../../shared/plugins/holds';
import type { NeedsYou, SessionGroup, SessionSummary } from '../../shared/types';
import { tabButton, type TabButton, type TabButtonTab } from '../rules/claude';
import type { LeaveButton } from '../../shared/config/settings';
import { inView } from '../rules/session-filter';
import { projectsForSwitcher, type SwitcherModel } from '../rules/switcher';
import { displayName, entityKey, projectRootExists, sessionsByKey } from '../rules/sessions';
import { asksForYou, sessionPart, type NudgeStatus } from '../status/rollup';
import { isNeeds, rankOf, shownState, type Strength } from '../status/shown';
import { sameOrder, store, type AppState, type SessionRun, type View } from './app';

/** What more than one surface reads out of the store: each takes the view it reads, so a repaint that calls one names those slices too. */

/** A project's name: the one you gave it, or its folder's. */
export const projName = (repoRoot: string, view: View<'projectNames'>): string => displayName(repoRoot, view.projectNames);

/** The groups belonging to one project, in registry order. */
export function projectGroups(repoRoot: string, view: GroupingView): SessionGroup[] {
  return shownGroups(view).groups.filter((g) => g.repoRoot === repoRoot);
}

/** The name of the group a session is filed in; undefined when it is in none, in one the registry no longer has, or in one with no name. */
export function groupNameOf(session: SessionSummary, view: GroupingView): string | undefined {
  const shown = shownGroups(view);
  return shown.groups.find((g) => g.id === shown.groupOf[entityKey(session)])?.name || undefined;
}

/** The tab a session is open in, if any. */
export function runWith(sessionId: string, view: View<'sessionRuns'> = store.get()): SessionRun | undefined {
  return view.sessionRuns.find((t) => t.session.id === sessionId);
}

/** Whether a tab holds the session with its claude started and not yet gone: set once the start resolves, cleared when the window handles the exit. */
export function sessionRunning(sessionId: string, view: View<'sessionRuns'> = store.get()): boolean {
  return (runWith(sessionId, view)?.terminalId ?? null) !== null;
}

/** A tab as its button and its menu's leave items read it (`TabButtonTab`): its own flags, and whether a tab of its session is starting. */
export function leaveTab(tab: SessionRun, view: View<'sessionRuns'> = store.get()): TabButtonTab {
  return { ...tab, sessionStarting: sessionStarting(entityKey(tab.session), view) };
}

/** Whether a tab of the session is starting, which leaves no claude yet to ask to leave for a finish (`finishSessions`). */
export function sessionStarting(key: string, view: View<'sessionRuns'> = store.get()): boolean {
  return view.sessionRuns.some((t) => entityKey(t.session) === key && t.starting);
}

/** A tab's button (`tabButton`), as the settings say (`Settings.leaveButton`), stop then close until they are read; null for none. */
export function tabButtonOf(tab: SessionRun, view: View<'settings' | 'sessionRuns'> = store.get()): TabButton | null {
  return tabButtonFor(tab, view.settings?.leaveButton.value ?? 'stop-close', view);
}

/** What the button of `tab` does and draws for `choice`, as the setting `leaveButton` names one. */
export function tabButtonFor(tab: SessionRun, choice: LeaveButton, view: View<'sessionRuns'> = store.get()): TabButton | null {
  return tabButton(leaveTab(tab, view), choice);
}

let ranking: { list: readonly string[]; registry: NeedsYouRegistry; strength: Strength } | null = null;

/**
 * The strength order in force (`Settings.strength`), as it ranks, over the needs-you categories as they stand: the default until the settings are read.
 * The same object for as long as the list and the needs-you registry are, through every read of the settings that leaves the list so, so a surface can tell a change of it by identity (`statusChanges`); a new registry with the same categories makes a new one, which only repaints more than it needs to.
 */
export function strengthNow(view: View<'settings' | 'needsYouTypes'>): Strength {
  const list = view.settings?.strength.value ?? DEFAULT_STRENGTH;
  if (ranking?.registry !== view.needsYouTypes || !sameOrder(ranking.list, list)) {
    const registry = view.needsYouTypes;
    ranking = { list, registry, strength: { order: expandedStrength(list, registry), categoryOf: (type) => categoryOf(registry, type) } };
  }
  return ranking.strength;
}

/**
 * What a session's own dot shows, wherever one stands for one session: what its tab says (`tabDot`), where it says anything, since the last report then describes a claude that has gone or is going; otherwise the first in the strength order of its status as its hooks last reported it and its needs-you reasons (`shownState`).
 * A roll-up reads the status and the reasons itself (`sessionNudge`).
 */
export function dotStatus(id: string, view: View<'statuses' | 'sessionRuns' | 'needsYou' | 'pluginSessionData' | 'pluginHolds' | 'settings' | 'needsYouTypes'>): string | undefined {
  const tab = runWith(id, view);
  return (tab && tabDot(tab)) ?? shownState(view.statuses.get(id), view.needsYou.get(id) ?? [], strengthNow(view), mutedNeedsYou(view).has(id));
}

/**
 * What a tab says in its session's dot: `stopping` while its claude has been asked to leave and has not, however long that takes; otherwise nothing.
 * The ask can go unanswered, and only this says so, since the tab's button turns into a force after its first moment, until the force is pressed.
 */
export function tabDot(tab: SessionRun): 'stopping' | undefined {
  return tab.stopping && tab.terminalId !== null ? 'stopping' : undefined;
}

/** The session behind an id, from its tab or the list; null for one the app no longer has. */
export function sessionById(id: string, view: View<'sessions' | 'sessionRuns'> = store.get()): SessionSummary | null {
  return runWith(id, view)?.session ?? view.sessions.find((s) => s.id === id) ?? null;
}

/**
 * The sessions the sidebar can show: every session on disk, plus the open tabs whose session has not written a transcript yet (so a fresh session appears in its project immediately).
 * A tab's id is the session's real id from the moment it is created, so this adds a row that the transcript later fills in — never a second row beside it.
 */
export function visibleSessions(view: View<'sessions' | 'sessionRuns'>): readonly SessionSummary[] {
  return visibleFrom(view.sessions, view.sessionRuns);
}

/** What a view's query is asked over: every session the sidebar can show but one on its way to the trash, finished ones included, so the view's own query decides about them. */
export function viewableSessions(view: View<'sessions' | 'sessionRuns' | 'pendingDeletes'>): SessionSummary[] {
  return visibleSessions(view).filter((session) => !view.pendingDeletes.has(entityKey(session)));
}

/**
 * `compute`, answering again what it answered last while it is asked about the same inputs, by identity.
 * A status change makes the switcher and the rail ask for the session pools several times over, and their inputs (the listing, the tabs, the finished marks) do not move with a status; an answer kept is read-only, since every caller shares it.
 */
function lastAnswer<A extends readonly unknown[], R>(compute: (...inputs: A) => R): (...inputs: A) => R {
  let last: { inputs: A; answer: R } | null = null;
  return (...inputs) => {
    if (last?.inputs.length === inputs.length && last.inputs.every((input, i) => input === inputs[i])) return last.answer;
    const answer = compute(...inputs);
    last = { inputs, answer };
    return answer;
  };
}

const visibleFrom = lastAnswer((sessions: SessionSummary[], tabs: readonly SessionRun[]): readonly SessionSummary[] => {
  const tips = sessionsByKey(sessions);
  const knownIds = new Set(sessions.map((s) => s.id));
  const pending = tabs.filter((t) => !knownIds.has(t.session.id)).map((t) => t.session);
  return [...pending, ...tips.values()];
});

/** The switcher's project pool: every project's tips minus finished/pending-delete, independent of the search text and active project so you can always navigate to any project. */
export function switcherPool(view: View<'sessions' | 'sessionRuns' | 'finished' | 'pendingDeletes'>): readonly SessionSummary[] {
  return switcherPoolFrom(visibleSessions(view), view.finished, view.pendingDeletes);
}

const switcherPoolFrom = lastAnswer((visible: readonly SessionSummary[], finished: AppState['finished'], pendingDeletes: AppState['pendingDeletes']): readonly SessionSummary[] =>
  viewPool(visible, false, { finished, pendingDeletes }),
);

/**
 * The projects whose sessions on disk are all finished, each with those sessions: such a project stays listed, empty and saying so, until its sessions are deleted.
 * One rule for the session list, the switcher and the fall back to All, so no surface lists a project another has dropped.
 */
export function finishedOnlyProjects(view: View<'sessions' | 'sessionRuns' | 'finished' | 'pendingDeletes'>): ReadonlyMap<string, SessionSummary[]> {
  return finishedOnlyFrom(view.sessions, view.sessionRuns, view.finished, view.pendingDeletes);
}

const finishedOnlyFrom = lastAnswer(
  (sessions: SessionSummary[], tabs: readonly SessionRun[], finished: AppState['finished'], pendingDeletes: AppState['pendingDeletes']): ReadonlyMap<string, SessionSummary[]> => {
    const view = { sessions, sessionRuns: tabs, finished, pendingDeletes };
    const all = visibleSessions(view);
    const shown = new Set(viewPool(all, false, view).map((s) => s.repoRoot));
    const kept = new Map<string, SessionSummary[]>();
    for (const session of viewPool(all, true, view)) {
      if (!shown.has(session.repoRoot)) kept.set(session.repoRoot, [...(kept.get(session.repoRoot) ?? []), session]);
    }
    return kept;
  },
);

/** Every project the switcher lists: one with a session in view, or one whose sessions are all finished. */
export function listedProjects(view: View<'sessions' | 'sessionRuns' | 'finished' | 'pendingDeletes'>): Set<string> {
  return new Set([...switcherPool(view).map((s) => s.repoRoot), ...finishedOnlyProjects(view).keys()]);
}

/**
 * Every project in the switcher's pool, counted and rolled up in the list's order, with those whose sessions are all finished counted at none, and all of them together: the one roll-up the switcher, the sidebar's rail icon and a panel's session dialog read.
 * Answered again while what it is worked out from is the same, since its readers ask in the same frame after every status event, and at a thousand sessions each count walks all of them.
 */
export function switcherModel(view: View<'sessions' | 'sessionRuns' | 'finished' | 'pendingDeletes' | 'statuses' | 'acked' | 'needsYou' | 'pluginSessionData' | 'pluginHolds' | 'projectNames' | 'projectOrder' | 'settings' | 'needsYouTypes'>): SwitcherModel {
  return switcherModelFrom(switcherPool(view), view.statuses, view.acked, view.needsYou, view.projectNames, view.projectOrder, finishedOnlyProjects(view), mutedNeedsYou(view), strengthNow(view));
}

const switcherModelFrom = lastAnswer(projectsForSwitcher);

/** The sessions the switcher counts from, or with `finishedView` its finished ones, neither with a delete under way (see inView). */
function viewPool(all: readonly SessionSummary[], finishedView: boolean, view: View<'finished' | 'pendingDeletes'>): SessionSummary[] {
  return all.filter((s) => inView(entityKey(s), finishedView, view.finished, view.pendingDeletes));
}

/** The tabs actually on screen: a project view shows only its own. */
export function visibleRuns({ activeProject, sessionRuns: tabs }: View<'activeProject' | 'sessionRuns'>): readonly SessionRun[] {
  return activeProject ? tabs.filter((t) => t.session.repoRoot === activeProject) : tabs;
}

/**
 * Whether a project is dead, by the rule the session list and the switcher use, for the surfaces that hold only a repo root: the tab bar and the empty pane.
 * A root with no sessions to ask is not called dead.
 */
export function projectGone(repoRoot: string, view: View<'sessions' | 'sessionRuns'>): boolean {
  const sessions = visibleSessions(view).filter((s) => s.repoRoot === repoRoot);
  return sessions.length > 0 && !projectRootExists(sessions);
}

/** Whether a query is typed, which opens every fold and puts the filter's count and its Clear on screen. */
export function isFiltering({ filter }: View<'filter'>): boolean {
  return filter.query.trim() !== '';
}

/** What a session's dot and its tooltip are painted from, and so what `statusChanges` compares. */
export type StatusView = View<'statuses' | 'backgroundTasks' | 'acked' | 'needsYou' | 'pluginSessionData' | 'pluginHolds' | 'settings' | 'needsYouTypes' | 'pluginLinks'>;

/** The slices of `StatusView`, for a watcher that follows the dots. */
export const STATUS_SLICES = ['statuses', 'backgroundTasks', 'acked', 'needsYou', 'pluginSessionData', 'pluginHolds', 'settings', 'needsYouTypes', 'pluginLinks'] as const;

/**
 * The sessions whose status, background work, read mark, needs-you mark or a plugin's hold on it differs between two readings, or whose reasons name a link while the plugins' links changed: what a status change asks a surface to repaint, as a status event naming one session always has.
 * A change of the strength order (`strengthNow`) changes what any dot may show, so then every session with a status or a reason.
 */
export function statusChanges(before: StatusView, after: StatusView): Set<string> {
  if (strengthNow(before) !== strengthNow(after)) return new Set([...before.statuses.keys(), ...after.statuses.keys(), ...before.needsYou.keys(), ...after.needsYou.keys()]);
  const ids = new Set<string>();
  // A plugin's link's label came or changed: the tooltip of every session whose reasons name a link says it.
  if (before.pluginLinks !== after.pluginLinks) for (const [id, reasons] of after.needsYou) if (reasons.some(isLinkReason)) ids.add(id);
  for (const id of new Set([...before.statuses.keys(), ...after.statuses.keys()])) if (before.statuses.get(id) !== after.statuses.get(id)) ids.add(id);
  for (const id of new Set([...before.backgroundTasks.keys(), ...after.backgroundTasks.keys()])) if (!sameOrder(before.backgroundTasks.get(id) ?? [], after.backgroundTasks.get(id) ?? [])) ids.add(id);
  for (const id of new Set([...before.acked, ...after.acked])) if (before.acked.has(id) !== after.acked.has(id)) ids.add(id);
  // Every reason and its time, since a reason added beside another, or a newer one past a hold, changes the dot or its tooltip.
  for (const id of new Set([...before.needsYou.keys(), ...after.needsYou.keys()])) if (!sameReasons(before.needsYou.get(id) ?? [], after.needsYou.get(id) ?? [])) ids.add(id);
  // A hold that came, went or moved, which can mute or lift what a dot shows.
  if (before.pluginSessionData !== after.pluginSessionData || before.pluginHolds !== after.pluginHolds) {
    const was = pluginHoldsOf(before.pluginSessionData, before.pluginHolds);
    const now = pluginHoldsOf(after.pluginSessionData, after.pluginHolds);
    for (const id of new Set([...was.keys(), ...now.keys()])) if (was.get(id) !== now.get(id)) ids.add(id);
  }
  return ids;
}

/** Whether two lists of a session's reasons are the same reasons from the same times, in the same order. */
function sameReasons(a: readonly NeedsYou[], b: readonly NeedsYou[]): boolean {
  return a.length === b.length && a.every((reason, i) => reason.type === b[i]?.type && reason.at === b[i].at);
}

/** The sessions whose tab says something else in their dot between two readings of the tabs (`tabDot`), such as one whose claude was asked to leave: what a change of the tabs asks a session's dot to repaint (`dotStatus`). */
export function tabDotChanges(before: View<'sessionRuns'>, after: View<'sessionRuns'>): Set<string> {
  const dots = (view: View<'sessionRuns'>): Map<string, string | undefined> => new Map(view.sessionRuns.map((t) => [t.session.id, tabDot(t)]));
  const was = dots(before);
  const is = dots(after);
  return new Set([...was.keys(), ...is.keys()].filter((id) => was.get(id) !== is.get(id)));
}

/** A session's part in a roll-up (`sessionPart`), read out of the store: a needs-you mark a plugin's hold holds back rolls up as read. */
export function sessionNudge(id: string, view: View<'statuses' | 'acked' | 'needsYou' | 'pluginSessionData' | 'pluginHolds' | 'settings' | 'needsYouTypes'>): NudgeStatus {
  return sessionPart(view.statuses.get(id), view.needsYou.get(id) ?? [], mutedNeedsYou(view).has(id), view.acked.has(id), strengthNow(view));
}

/** Whether a session asks for you now, by the rule its dot and the switcher's count follow. */
export function sessionAsks(id: string, view: View<'statuses' | 'acked' | 'needsYou' | 'pluginSessionData' | 'pluginHolds' | 'settings' | 'needsYouTypes'>): boolean {
  return asksForYou(sessionNudge(id, view));
}

/** Where what a session's dot shows stands in the strength order, lower first; null for a state the order does not name. */
export function sessionRank(id: string, view: View<'statuses' | 'needsYou' | 'pluginSessionData' | 'pluginHolds' | 'settings' | 'needsYouTypes'>): number | null {
  const strength = strengthNow(view);
  const rank = rankOf(shownState(view.statuses.get(id), view.needsYou.get(id) ?? [], strength, mutedNeedsYou(view).has(id)), strength);
  return Number.isFinite(rank) ? rank : null;
}

/**
 * Whether a session's dot shows as read: marked read, or showing a needs-you mark a plugin's hold holds back, such as a set-aside mark's, which looks read and stays so while the hold stands (decided 2026-10-29).
 * The dot still shows the mark, so its reason is there when you pick the session up again.
 */
export function shownRead(id: string, shown: string | undefined, view: View<'acked' | 'needsYou' | 'pluginSessionData' | 'pluginHolds' | 'settings'>): boolean {
  return view.acked.has(id) || (isNeeds(shown) && mutedNeedsYou(view).has(id));
}

/** What the holds on sessions' needs-you reasons are read from: the plugins' parts, with where each plugin's hold is in them. */
export type HoldsView = View<'pluginSessionData' | 'pluginHolds'>;

let holds: { parts: HoldsView['pluginSessionData']; pluginHolds: HoldsView['pluginHolds']; held: ReadonlyMap<string, Hold> } | null = null;

/**
 * Every session a plugin holds, with the farthest hold on it (`pluginHoldsOf`, decision 0391), such as a session set aside.
 * Kept for what it was made from, since every roll-up of a repaint asks for it.
 */
export function heldSessions(view: HoldsView): ReadonlyMap<string, Hold> {
  if (holds?.parts !== view.pluginSessionData || holds.pluginHolds !== view.pluginHolds) holds = { parts: view.pluginSessionData, pluginHolds: view.pluginHolds, held: pluginHoldsOf(view.pluginSessionData, view.pluginHolds) };
  return holds.held;
}

let muted: { needsYou: ReadonlyMap<string, readonly NeedsYou[]>; held: ReadonlyMap<string, Hold>; ids: ReadonlySet<string> } | null = null;

/**
 * The sessions whose whole needs-you mark a hold holds back (`heldBack`): what every dot and roll-up reads as read.
 * Kept for the reasons and the holds it was made from, since every roll-up of a repaint asks for it.
 */
export function mutedNeedsYou(view: HoldsView & View<'needsYou'>): ReadonlySet<string> {
  const held = heldSessions(view);
  if (muted?.needsYou !== view.needsYou || muted.held !== held) {
    const ids = new Set([...held].filter(([id, hold]) => heldBack(view.needsYou.get(id), hold)).map(([id]) => id));
    muted = { needsYou: view.needsYou, held, ids };
  }
  return muted.ids;
}
