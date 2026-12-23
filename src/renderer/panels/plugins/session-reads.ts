import { entityKey, projectGoneReason, sessionLabel, unstartableReason, worktreeMarkState } from '../../rules/sessions';
import { leaveAction, notLeftWords, type LeaveAction, type TabButtonMark } from '../../rules/claude';
import { store } from '../../state/app';
import { shownGroups, shownNesting } from '../../state/structure';
import { dotStatus, leaveTab, projName, projectGone, projectGroups, runWith, sessionById, sessionNudge, shownRead, strengthNow, tabButtonFor } from '../../state/views';
import type { LeaveButton } from '../../../shared/config/settings';
import { asksForYou, strongestNudge } from '../../status/rollup';
import { isNeeds, showsRead } from '../../status/shown';
import { statusLabel } from '../../status/state-lines';
import type { LeaveShortcut, ProjectsApi, SessionInfo, SessionRunInfo, StructureApi } from './app-api';

/** Session `id` as a plugin reads it, null for a session the app does not have. */
export function sessionInfo(id: string): SessionInfo | null {
  const session = sessionById(id);
  if (!session) return null;
  const view = store.get();
  const key = entityKey(session);
  const status = dotStatus(id, view) ?? null;
  const worktree = worktreeMarkState(session);
  return {
    id: session.id,
    title: sessionLabel(session),
    transcript: session.transcript,
    cwd: session.cwd,
    repoRoot: session.repoRoot,
    isRepo: session.isRepo,
    checkouts: session.checkouts.map(({ root, gone, at }) => ({ root, gone, at })),
    supersededCopies: session.supersededCopies.map(({ stamp, at, missing }) => ({ stamp, at, missing })),
    finished: view.finished.has(key),
    nestedUnder: shownNesting(view).parentOf[key] ?? null,
    unstartable: unstartableReason(session),
    status,
    read: showsRead(status, shownRead(id, status ?? undefined, view)),
    project: projName(session.repoRoot, view),
    siblings: session.isSibling ? session.siblingIds.length : 0,
    worktree: worktree ? { muted: worktree.muted, tooltip: worktree.tooltip } : null,
  };
}

/** The sessions held in the terminal area, running or cold, in the order the terminal area took them up, which a tab bar's drag does not change. */
export function sessionRuns(): readonly SessionRunInfo[] {
  return store.get().sessionRuns.map((run) => ({ id: run.session.id, run: run.token, cold: run.terminalId === null, starting: run.starting, stopping: run.stopping, notLeft: notLeftWords(run) }));
}

/** The strongest of sessions `ids` that asks for you, as the tab bar's fold reads them (each one's roll-up part), by the strength order, and the words the fold says it with; null where none asks. */
export function askingOf(ids: readonly string[]): { nudge: string; words: string } | null {
  const view = store.get();
  const nudge = strongestNudge(
    ids.map((id) => sessionNudge(id, view)).filter(asksForYou),
    strengthNow(view),
  );
  if (nudge === null) return null;
  return { nudge, words: isNeeds(nudge) ? 'needs you' : `is ${statusLabel(nudge).toLowerCase()}` };
}

/** Session `id`'s leave item `action` as its menu builds it, by the menu's rule (`leaveAction`): its words, why it is unavailable, null where it is not, the mark its press takes, and whether it is the force of the leave under way, once forceable; null for a session not held. */
export function leaveItemOf(id: string, action: LeaveAction): { label: string; unavailable: string | null; mark: TabButtonMark; forces: boolean } | null {
  const run = runWith(id);
  if (!run) return null;
  const item = leaveAction(leaveTab(run), action);
  return { label: item.label, unavailable: item.disabled ? item.tooltip : null, mark: item.mark, forces: item.mark !== action };
}

/** What the button of session `id`'s tab does and draws for `choice`, by the rule a tab's button follows; null for a session not held or no button. */
export function leaveShortcut(id: string, choice: LeaveButton): LeaveShortcut | null {
  const run = runWith(id);
  const button = run ? tabButtonFor(run, choice) : null;
  return button && { action: button.action, mark: button.mark, label: button.label, tooltip: button.tooltip, disabled: button.disabled };
}

/** The projects as a plugin reads them, `app.projects`; `watch` held for the plugin by `held`, its listener guarded by `call`; `reveal` the session list's. */
export function projectsOf(held: (release: () => void) => () => void, call: (where: string, fn: () => void) => () => void, reveal: (root: string) => void): ProjectsApi {
  return {
    reveal,
    order: () => store.get().projectOrder,
    onShow: () => store.get().activeProject,
    name: (root) => projName(root, store.get()),
    gone: (root) => (projectGone(root, store.get()) ? projectGoneReason(root) : null),
    watch: (fn) => held(store.watch(['projectOrder', 'activeProject', 'projectNames', 'sessions', 'sessionRuns'], call('a projects watch', fn))),
  };
}

/** The groups drawn as a plugin reads them, `app.structure`: those of the grouping in force, and which a session is drawn in, its head's for a nested one. */
export function structureOf(held: (release: () => void) => () => void, call: (where: string, fn: () => void) => () => void): StructureApi {
  return {
    groupOf: (id) => shownGroups(store.get()).groupOf[id] ?? null,
    groups: (project) => projectGroups(project, store.get()).map(({ id, name }) => ({ id, name })),
    watch: (fn) => held(store.watch(['pluginData', 'pluginGroupings', 'pluginNestings', 'pluginSessionData', 'settings'], call('a structure watch', fn))),
  };
}
