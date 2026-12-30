// The bundle's stylesheets come in the order of these imports: what every module draws with, then the services', then the panel tree's and the panel types' own, each module's beside it.
import type { MenuItem, SessionSurface } from '@ortho-code/claude-ui-plugin-kit/app';
import './base.css';
// The app's colours of code by its kind, public tokens a plugin draws with too.
import './ui/syntax.css';
// The kinds of link, given before any module that draws them loads.
import '../kinds/in-window';
import { usePluginLinks } from '../kinds/plugins';
// The services the sidebar's list draws with are imported here for their stylesheets' place in that order, ahead of every panel.
import './ui/menu';
import { hideToast, showToast } from './ui/toast';
import './window/notifications';
import './dialogs/dialogs';
import { tellLoadAgain, tellPluginProblems } from './dialogs/settings/plugin-blocks';
import { followPluginProblems, tellSessionItemNames, watchSettings } from './dialogs/settings/settings';
import { itemNamesInForce } from './panels/plugins/session-actions';
import './status/project-gone';
import { startChrome } from './window/chrome';
import './ui/flash';
import { initTree, loadLayout, startPanels, treeContextChanged, treeSessionsChanged } from './panels/tree';
import { WHERE_SLICES, whereOf } from './panels/run';
import { paneFollows } from './panels/types/claude/pane';
import { switchWorkspaceTerminal } from './panels/types/claude/terminals';
import { restoreOpenTabs } from './panels/types/claude/restore';
import { claudeWatch } from './panels/types/claude/watch';
import { sessionsWatch } from './panels/types/sessions/watch';
import { fullRead, orderForListing } from './panels/types/sessions/read';
import { forgetDeletedGroupFolds, restoreListScroll } from './panels/types/sessions/stored-view';
import { claudeAnswers, pressHeldTab } from './panels/types/claude/asks';
import { pressLeaveButton } from './panels/types/claude/closing';
import { setBars } from './panels/types/claude/index';
import type { Asks } from './panels/contract';
import { sessionsAnswers } from './panels/types/sessions/asks';
import { persistUi, restoreUiState, startSavingUi } from './window/view-saving';
import { store, withEntry } from './state/app';
import { runWith } from './state/views';
import { typingOnShow } from './panels/types/claude/session-runs';
import { isQuitting } from './window/quitting';
import { holdRunsFor } from './panels/types/claude/run-holds';
import { answerReturnTo } from './panels/types/claude/return-to';
import { startedByClaude } from '../shared/status/scheduled';
import { usePluginSessions } from './state/plugin-sessions';
import { clearNeedsYou, watchSwitchedOff } from './state/needs-you';
import type { NeedsYouRegistry } from '../shared/status/needs-you';
import { setScheduled, setStatus } from './state/statuses';
import { installTooltips } from './ui/tooltip';
import { startLooks } from './status/looks';
import { routeTerminals } from './ui/terminal';
import { askPlatform } from './ui/platform';
import { registerOpener, open } from './panels/plugins/openers';
import { openLink } from './panels/plugins/open-link';
import { tellPrompt } from './panels/plugins/session-life';
import { loadAgain, pluginsStarted, startPluginWindows } from './panels/plugins/loader';
import { answerPluginAsks } from './panels/plugins/command';
import { MAIN_WINDOW } from './panels/plugins/windows';
import { onPluginProblems, problemsOf } from './panels/plugins/problems';
import { look } from './panels/plugins/look';
import { hostOf } from './panels/types/builtin';

// A disk change fired: re-read sessions; the store tells the list and the tabs only when the structure actually changed (a new/removed session, a rename, or a new branch becoming the tip).
// Statuses and pins arrive on their own channels, so we don't refetch them here.
// A project the listing brings for the first time gets its place in the project order in the same change, so it can be moved at once.
// As of when it asked: changes close together send reads that can land out of order, and the listing asked first must not land over one asked after it.
async function refreshFromDisk(): Promise<void> {
  const readAt = store.stamp();
  const sessions = await window.claudeUi.listSessions();
  const projectOrder = await orderForListing(sessions);
  store.set({ sessions, ...(projectOrder ? { projectOrder } : {}) }, { readAt });
}

// --- Wiring ---

// Output and exits reach a tab through the sink it bound when it started (terminal.ts routes them by terminal id, for tabs and panels alike).
routeTerminals();
// Whether this is WSL decides what Ctrl+V does in every terminal (terminal.ts) and whether a path's menu offers its Windows form (copy-path.ts).
void askPlatform();
// A link main could not open says so wherever it was pressed, since a press that opens nothing would otherwise look like one that was not felt.
window.claudeUi.onOpenFailed((url, problem) => showToast(`Couldn't open ${url}: ${problem}`));

// --- What the store tells ---
// Subscribed before start-up sets anything, and told in this order.

// Each built-in's own, in blocks (panels/types/*/watch.ts): the rules, which set state as they are told, before any repaint that draws it; no order across the two types matters (measured in 08a6ac4).
sessionsWatch.rules();
claudeWatch.rules();
sessionsWatch.repaints();
claudeWatch.repaints();

// The view you are leaving behind — the filter, the folds, the help's fold — is kept for the next launch; the snapshot is compared before it is written, so a change that ends where it began costs nothing.
store.watch(['filter', 'folds', 'queryHelpOpen'], () => persistUi());

// The panels run where you are: in the tab on show's folder, or without one in the project's root, or in nothing in the All view.
// Told of the slices `whereOf` reads, the tabs among them: a `/clear` or a move into another folder changes the session under the same tab.
store.watch(WHERE_SLICES, treeContextChanged);

// A panel's rows mark the sessions they started or name — each one's title, status dot and the work behind it, mark read, whether it runs and the plugins' marks, such as its note's, with the parts they read — so the panels hear of every change to those, to the strength order and the categories that decide what a dot shows, and to which sessions a panel's rows started (its data, panels/links.ts).
store.watch(['sessions', 'statuses', 'backgroundTasks', 'acked', 'needsYou', 'pluginSessionData', 'pluginHolds', 'sessionRuns', 'panelData', 'settings', 'needsYouTypes', 'sessionMarks', 'pluginSessionData'], treeSessionsChanged, { frame: true });

startLooks((slices, fn) => store.watch(slices, fn), store.get());

window.claudeUi.onSessionStatus((id, status, tabToken, event, background, prompt, source) => {
  // The terminal area's part first: a cleared session's successor is the tab's, a prompt calls off a stop, and the history on show reads what was added.
  claudeWatch.sessionStatus(id, tabToken, event);
  // 'start' reports which session a tab is running, not a state it is in — and it fires mid-session on clear and compact, where setting a status would wipe a live one.
  // The one SessionStart that does mean a state (a compaction ending) reaches us as 'ready', not as this.
  if (status === 'start') return;
  // An end reported from another tab than the one holding the session is not the session's: a claude that resumed a session another tab runs is asked to leave for it (`adoptResumed`), and reports the session's end on its way out while it runs on.
  // Only an end: one the app reads from a transcript carries the tab the status file last named, which after a restart is not the tab running the session now, and is the session's all the same.
  const holder = runWith(id);
  if (event === 'SessionEnd' && tabToken && holder && holder.token !== tabToken) return;
  setStatus(id, status, background);
  // A prompt you submitted is you acting on the session, which settles what it needed you for and is told to the plugins (`tellPrompt`), such as set aside's, which takes its mark off; a turn claude started itself is not (`startedByClaude`), against what the session has scheduled: what its last Stop listed, and the crons its tab kept from the claude before, which come back with a resume and can fire before any Stop lists them.
  // Without the prompt, as from a script older than this window, it is taken as yours.
  if (event === 'UserPromptSubmit') {
    const scheduled = [...(store.get().scheduledTasks.get(id) ?? []), ...(runWith(id)?.scheduledWhenStopped ?? [])].map((task) => task.prompt);
    if (prompt === undefined || !startedByClaude(prompt, scheduled, source)) {
      clearNeedsYou(id, 'prompt');
      tellPrompt(id);
    }
  }
  // A new session's title isn't on disk immediately; re-read on its status events until it is (this also replaces the tab's own stand-in row with the real one).
  if (runWith(id) && !store.get().sessions.some((s) => s.id === id)) void refreshFromDisk();
});

// A claude starting on a session: a tab whose claude went on in another, by `/clear` or its own `/resume`, takes that one over.
window.claudeUi.onSessionStart((id, tabToken, source) => claudeWatch.sessionStart(id, tabToken, source));

// What a session's last Stop left scheduled, for its clock; the terminal area's part first, as for a status.
window.claudeUi.onSessionScheduled((id, tasks) => {
  claudeWatch.sessionScheduled(id);
  setScheduled(id, tasks);
});

window.claudeUi.onSessionModel((id, model) => {
  store.set({ switchedModel: withEntry(store.get().switchedModel, id, model) });
});

// The sidebar keeps itself current: a transcript created or changed on disk re-renders it.
// So does the history on show.
window.claudeUi.onSessionsChanged(() => {
  void refreshFromDisk();
  claudeWatch.sessionsChanged();
});

// Without the CLI every tab would open on "command not found", which reads as this app being broken rather than as a missing prerequisite.
// Say which one, and stay on screen until dismissed.
window.claudeUi.onClaudeMissing(() => {
  showToast('The claude CLI was not found on your PATH. Install it and restart claude-ui.', true);
});

// The settings file: a toast while it does not parse, and an open Settings kept current (settings.ts).
const settingsRead = watchSettings();

// The window's own title bar, where the app draws its chrome (chrome.ts).
void startChrome();

installTooltips();
// A web address opens in the browser.
registerOpener('url', ({ url }) => window.claudeUi.openExternal(url));
// What a press in a plugin's window of its own opens, opened here, as a press here would.
window.claudeUi.onOpenInMainWindow((thing) => open(thing));
const terminalArea = {
  ...claudeAnswers,
  revealGroup: (repoRoot: string, groupId: string | null) => hostOf('sessions').revealGroup(repoRoot, groupId),
  revealProject: (repoRoot: string) => hostOf('sessions').revealProject(repoRoot),
  // A held session as a press on its tab opens it; any other as its menu's Open does, through the host, which brings the terminal area into view.
  openSession: (id: string, prompt?: string) => {
    // One that a prompt can start goes through the host too, since a press on a tab hands claude none.
    const startsWithPrompt = Boolean(prompt) && runWith(id)?.terminalId == null;
    if (startsWithPrompt || !pressHeldTab(id)) hostOf('sessions').openSession(id, prompt);
  },
  // Through the host, which brings the terminal area into view, where the new session's tab is.
  openNewSession: (...args: Parameters<Asks['openNewSession']>) => hostOf('sessions').openNewSession(...args),
  openWorktreeSession: (repoRoot: string, groupId?: string) => hostOf('sessions').openWorktreeSession(repoRoot, groupId),
  forkSession: (id: string) => hostOf('sessions').forkSession(id),
  selectProject: (repoRoot: string | null) => hostOf('sessions').selectProject(repoRoot),
  showInList: (id: string) => hostOf('sessions').showInList(id),
  sessionMenu: (id: string, from: SessionSurface, own?: readonly MenuItem[]) => hostOf('sessions').sessionMenu(id, from, own),
  bringIntoView: () => hostOf('claude').bringIntoView(),
  openLink: (link: string, folder: string) => openLink(link, folder, (url) => open({ kind: 'url', url })),
  pressLeaveButton,
  setBars,
  typing: typingOnShow,
  quitting: isQuitting,
  holdRuns: holdRunsFor,
  returnTo: answerReturnTo,
};
// The plugins with window code, loaded when first needed, an open of what one opens or a panel of one of its types, or as the window starts where one asks to.
// Asked here, ahead of the sessions' full read that asks again, since a plugin loaded as the window starts may read its parts and its options in its `activate`.
const partsHeld = window.claudeUi.getPluginSessions().then(usePluginSessions, (error: unknown) => window.claudeUi.log('error', 'plugin', `the plugins' parts beside each session could not be read as the window started: ${String(error)}`));
tellLoadAgain(loadAgain);
tellPluginProblems(problemsOf);
onPluginProblems(followPluginProblems);
answerPluginAsks();
startPluginWindows(terminalArea, look, MAIN_WINDOW, Promise.all([partsHeld, settingsRead.catch(() => undefined)]).then(() => undefined));
// Settings names what `sessionActions` gives that matches no item, the plugins' actions among them.
tellSessionItemNames(itemNamesInForce);
// The window's layout, drawn now so the first paint is already the window: the default layout until the file has been read, which the start-up below does before it draws a single row.
initTree({
  where: () => whereOf(store.get()),
  showToast,
  hideToast,
  // The asks each panel of the app's own can make, answered by the terminal area and by the sidebar.
  asks: { ...claudeAnswers, ...sessionsAnswers },
});
/** The needs-you categories and types in force, as main read them, `needsYou` in settings.json applied; a mistake in that is Settings' to name. */
function useNeedsYouTypes(registry: NeedsYouRegistry): void {
  store.set({ needsYouTypes: registry });
}

// Restore the last-active project and open tabs, then scope the tab bar + terminal to that project.
void (async () => {
  // Before the marks are read and the tabs restored, so a type you switched off marks nothing at launch and its marks from before are settled as they arrive.
  useNeedsYouTypes(await window.claudeUi.getNeedsYouTypes());
  window.claudeUi.onNeedsYouTypes(useNeedsYouTypes);
  // The views in force, before the list's first draw, since the list draws the view it shows.
  store.set({ views: await window.claudeUi.getViews() });
  window.claudeUi.onViews((views) => store.set({ views }));
  // The plugins' kinds and their last links, before the list's first draw, so a view's query naming a plugin's kind reads and its rows show their marks.
  usePluginLinks(await window.claudeUi.getPluginLinks());
  window.claudeUi.onPluginLinks(usePluginLinks);
  // The plugins' parts and session fields, asked as the window started, before the list's first draw and the filter you left, so a query naming a session field reads; main tells them again after a delete, and when which plugins are in force changed.
  await partsHeld;
  window.claudeUi.onPluginSessions(usePluginSessions);
  watchSwitchedOff();
  // Before the first render: restoring filters afterwards would draw the whole list and then visibly cut it down.
  const { scrollTop, view } = await restoreUiState();
  // Before the rows and the tabs too: placing the layout moves the sidebar and the terminal area into it, and a move is cheapest, and invisible, while they are still empty.
  await loadLayout();
  // After the settings, which name the grouping the list is drawn by, so the first draw is never regrouped.
  await settingsRead.catch(() => undefined);
  // With the project you were in and the view you left, which scope and filter the first draw.
  await fullRead({ startUp: view });
  forgetDeletedGroupFolds(store.get());
  startSavingUi();
  // The list follows the tabs as they come (`listFollowsTabs`): drawn again for a restored "open" or "live" filter, which are questions about the tabs, and its rows marked open otherwise.
  // After the plugins that load with the window, the tabs among them, so what they hold is built first, in their order.
  await pluginsStarted();
  await restoreOpenTabs();
  // Last, because there is nothing to scroll until the rows are on screen.
  // Later renders carry the offset along themselves.
  restoreListScroll(scrollTop);
  switchWorkspaceTerminal(store.get().activeProject);
  // After the tabs, so a panel's first run is in the restored tab's folder rather than once for the project and again for the tab.
  startPanels();
})();
paneFollows(store.get());
