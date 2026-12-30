import type { LeaveAction, LeaveShortcut, ProjectsApi, SessionInfo, SessionNeedsYou, SessionRunInfo, TabButtonMark } from '@ortho-code/claude-ui-plugin-kit/app';
import type { LeaveButton, SessionLink as SnapshotLink } from '@ortho-code/claude-ui-plugin-kit';
import { entityKey, projectGoneReason, sessionLabel, unstartableReason, worktreeMarkState } from '../../rules/sessions';
import { leaveAction, notLeftWords } from '../../rules/claude';
import { store } from '../../state/app';
import { shownNesting } from '../../state/structure';
import { dotStatus, leaveTab, listedProjects, mutedNeedsYou, projName, projectGone, runWith, sessionById, sessionNudge, shownRead, strengthNow, tabButtonFor, viewableSessions } from '../../state/views';
import { asksForYou, strongestNudge } from '../../status/rollup';
import { isNeeds, showsRead } from '../../status/shown';
import { statusLabel } from '../../status/state-lines';
import type { SessionSummary } from '../../../shared/types';
import type { Asks } from '../contract';
import { reasonsOf, snapshotLinks } from '../snapshot';
import { hold } from './registry';
import { inMainOf, type WindowPlace } from './windows';

/** Session `id` as a plugin reads it, null for a session the app does not have. */
export function sessionInfo(id: string): SessionInfo | null {
  const session = sessionById(id);
  return session && infoOf(session);
}

/** Every session the app has but one being deleted, finished ones included, each once, as a plugin reads it; a held one by its tab's copy, the newer one. */
export function allSessions(): SessionInfo[] {
  const view = store.get();
  // Two tabs can hold one session the listing does not have yet.
  const pool = new Map(viewableSessions(view).map((session) => [session.id, session]));
  return [...pool].map(([id, listed]) => infoOf(runWith(id, view)?.session ?? listed));
}

/** Why session `id` is marked as needing you, as a panel's sessions file gives it, and whether a plugin's hold holds that back; null for a session the app does not have. */
export function needsYouOf(id: string): SessionNeedsYou | null {
  const view = store.get();
  return sessionById(id, view) && { reasons: reasonsOf(id, view), muted: mutedNeedsYou(view).has(id) };
}

/** Session `id`'s links of the plugins' kinds, as a panel's sessions file gives them. */
export const linksOf = (id: string): readonly SnapshotLink[] => snapshotLinks(id, store.get());

function infoOf(session: SessionSummary): SessionInfo {
  const { id } = session;
  const view = store.get();
  const key = entityKey(session);
  const status = dotStatus(id, view) ?? null;
  const worktree = worktreeMarkState(session);
  return {
    id,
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
    projectName: projName(session.repoRoot, view),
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

/** The projects as plugin `name` reads and selects them, `app.projects`; its watch held for the plugin, its listener guarded by `call`. */
export function projectsOf(name: string, place: WindowPlace, area: Pick<Asks, 'revealProject' | 'selectProject'>, call: (where: string, fn: () => void) => () => void): ProjectsApi {
  return {
    reveal: (root) => area.revealProject(root),
    select: (root) => {
      inMainOf(name, place)('a project selected');
      // A project the switcher does not list would leave every surface on one with nothing in it.
      if (root !== null && !listedProjects(store.get()).has(root)) throw new Error(`${name} selects the project ${JSON.stringify(root)}, which the app does not list.`);
      area.selectProject(root);
    },
    order: () => store.get().projectOrder,
    shown: () => store.get().activeProject,
    name: (root) => projName(root, store.get()),
    gone: (root) => (projectGone(root, store.get()) ? projectGoneReason(root) : null),
    watch: (fn) => hold(name, store.watch(['projectOrder', 'activeProject', 'projectNames', 'sessions', 'sessionRuns'], call('a projects watch', fn))),
  };
}
