// First, and for its side effect: paths.ts pins the userData directory, and must run before any module computes a path from it.
// See the comment there.
import './paths';
import { app, BrowserWindow, ipcMain, Menu } from 'electron';
import { listedRecords, listSessions, trashSessions, worktreeExists } from './sessions/sessions';
import { onPluginLinks, pluginLinksNow, pluginsHeld, pluginsListed, windowFocused } from './plugins/runs';
import { followPluginChanges, pluginsInForceNow, pluginsLeftOutNow, pluginsReadNow, pluginsSwitchedOffNow, startPluginsInForce } from './plugins/in-force';
import { pluginListedFolders, pluginPanelRun, pluginTypes, pluginsOut } from './plugins/panels';
import { withPluginTypes } from './plugins/needs-you';
import { closeTerminals, liveTerminals, registerTerminalIpc, shellFolders, terminateAll } from './pty/terminal';
import { KILL_GRACE_MS, untilGone } from './pty/shell';
import { sweepLeftovers } from './pty/leftovers';
import { registerConfig, tellLayoutAgain } from './config/config';
import { registerFolders } from './window/folders';
import { registerPanelsIpc, stopAllPanels } from './panels/panels';
import { closeRuns, liveRuns } from './runs/runs';
import { forgetSessions, keepShellFolders, registerPanelData } from './panels/panel-data';
import { knowWhichSessionsExist, sessionsOnDisk } from './sessions/gone';
import { sessionGroupingOf } from '../shared/plugins/groupings';
import { sessionNestingOf } from '../shared/plugins/nestings';
import { forgetPluginSessions, registerPluginSessionData, tellPluginSessions } from './plugins/session-data';
import { sessionFieldOf } from '../shared/plugins/session-fields';
import { sessionSortOf } from '../shared/plugins/session-sorts';
import { commandBinDir, commandRequestsDir, logsDir } from './paths';
import { writeLauncher } from './command/launcher';
import { serveCommands } from './command/serve';
import { startLog, closeLog, errorText, lastClosed, log } from './logs/log';
import { registerUsageIpc, trimUsage } from './logs/usage';
import { headerLines, logGpuStatus, logProcessFailures, registerRendererLog } from './logs/diagnostics';
import { localTimestamp } from './files/stamp';
import { getHeldLinks, onHeldLinks, purgeSession, registerMetaIpc } from './sessions/meta';
import { migrateToSessionKeys } from './sessions/meta-store';
import { registerGroupsIpc } from './sessions/groups';
import { declarePageScheme, registerPageFrames } from './files/page-frames';
import { declarePluginScheme, pluginWindowsNow, registerPluginScheme } from './plugins/scheme';
import { letHostStart, registerPluginHost } from './plugins/host';
import { registerLoadAgain } from './plugins/load-again';
import { answerPluginCommand, registerPluginCommand } from './plugins/command';
import { moveEditorData } from './plugins/editor-move';
import { moveNotesData } from './plugins/notes-move';
import { movePinsData } from './plugins/pins-move';
import { moveSetAsideData } from './plugins/set-aside-move';
import { moveGroupsData } from './plugins/groups-move';
import { moveParentsData } from './plugins/parents-move';
import { moveTabsData } from './plugins/tabs-move';
import { moveHistoryPins } from './plugins/history-move';
import { registerPluginWindowsLeftOut } from './plugins/frozen';
import { registerFilesIpc } from './files/resolve';
import { registerCheckoutsIpc } from './checkouts/checkouts';
import { registerMarksIpc } from './status/marks';
import { readBundledNeedsYou } from './status/needs-you';
import { readBundledViews } from './views/bundled';
import { moveGroupNames, moveParentNames, moveNoteNames, moveOlderCopyNames, movePinNames, moveSetAsideNames, moveTabNames, moveTabOpenNames, moveToFullNames, pluginSettings, registerSettings, tellSettings } from './config/settings';
import { renamingFor } from './config/full-names-move';
import { registerLayoutState } from './panels/layout-state';
import { registerClipboardIpc } from './platform/clipboard';
import { registerLinkIpc } from './platform/links';
import { registerStatusIpc, clearStatuses } from './status/status';
import { installStatusHooks } from './status/hooks';
import { registerSessionsWatcher } from './sessions/watcher';
import { transcriptChanged } from './status/transcript-ends';
import { createWindow, currentWindow, registerWindowIpc } from './window/main-window';
import { registerPluginWindowIpc, tellEveryPage } from './plugins/windows';
import { learnMaximizeInset, registerGeometry } from './window/geometry';
import { registerAppKinds } from '../kinds';

// Before anything reads a query's fields; the plugins' kinds join them once the log is up to hear of a plugin that is wrong, and the views and settings wait for those.
registerAppKinds();
let pluginsRead: Promise<unknown> = Promise.resolve();

// `--no-sandbox` cannot be set from inside the app.
// Do NOT try `app.commandLine.appendSwitch('no-sandbox')`: it was tried and reverted, because it runs too late for the renderer, which then dies with a FATAL about /dev/shm permissions (misleading — /dev/shm is fine) and leaves an empty window painted in the background colour.
// Measured both ways with a throwaway XDG_CONFIG_HOME: argv flag clean, appendSwitch fatal.
// The switch has to be on the command line before Electron starts, so it belongs to whatever launches the app — the `start` script in development, and the packaged launcher's own arguments once there is one.

// The app stays on X11 (Xwayland) under WSLg.
// Do NOT add --ozone-platform=wayland: it paints this window solid white, with or without app.disableHardwareAcceleration().
// Both were tried and reverted.
// See docs/architecture/platforms.md, including the note on an all-arrow cursor, which looks like an X11 limitation but is WSLg's pointer state stuck.

// Only one claude-ui instance at a time; a second launch focuses the existing window.
// This may change if we add pop-out / multi-window sessions later.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  const launched = localTimestamp();
  startLog({ dir: logsDir, header: () => headerLines(launched) });
  pluginsRead = startPluginsInForce({ settings: pluginSettings, register: registerAppKinds });
  // The links sessions are held to, as meta keeps them, handed with each plugin's runs, and again whenever one is added.
  void getHeldLinks().then(pluginsHeld);
  onHeldLinks(pluginsHeld);
  logProcessFailures();
  registerRendererLog();
  void trimUsage();
  registerUsageIpc();
  logGpuStatus();
  app.on('second-instance', () => {
    const mainWindow = currentWindow();
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });
}

/**
 * The application menu, which is a platform decision rather than a preference.
 *
 * On Linux there is none, so the default File/Edit/View items — reload, dev tools, view source — stay out of a UI that drives everything itself.
 *
 * macOS cannot afford that.
 * There, Cmd+C/V/X/A/Z are delivered by menu ROLES, not by the focused web contents, so a null menu silently costs copy and paste everywhere, the terminal included.
 * This is the smallest menu that keeps them: the app menu macOS expects (About, Hide, Quit), the edit roles, and the window roles.
 * Nothing custom, so nothing to keep in sync.
 */
function installAppMenu(): void {
  if (process.platform !== 'darwin') {
    Menu.setApplicationMenu(null);
    return;
  }
  Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]));
}

ipcMain.handle('sessions:list', async () => {
  const sessions = await listSessions();
  // The plugins that read records hear of each listing, which is when main has read what changed.
  pluginsListed(listedRecords());
  return sessions;
});
ipcMain.handle('sessions:worktreeExists', (_event, repoRoot: string, name: string) => worktreeExists(repoRoot, name));
ipcMain.handle('sessions:delete', async (_event, id: string) => {
  // The renderer confirms via its own modal (a native dialog flickers under WSLg), so here we just do the deletion: move the files to trash, then drop the session from metadata.
  await trashSessions([id]);
  await purgeSession(id);
  await clearStatuses([id]);
  // A row that started it would otherwise lead back to a session that is gone.
  await forgetSessions([id]);
  if (await forgetPluginSessions([id])) await tellPluginSessions();
});
// Read once, as the app starts, since they change only with the app; what you change of them is `needsYou` in settings.json, applied by the settings' read.
const bundledNeedsYou = readBundledNeedsYou();
// The same for the views, whose queries are read by the fields the needs-you types the app ships make, and by the kinds of link the plugins add; `views` in settings.json changes them.
const bundledViews = Promise.all([bundledNeedsYou, pluginsRead]).then(([needsYou]) => readBundledViews(needsYou));
// A window opened again from the Dock follows no close of the app's, so the log has nothing to say of it.
ipcMain.handle('app:lastClosed', () => (reopened ? 'unknown' : lastClosed()));
registerMetaIpc();
registerGroupsIpc();
registerMarksIpc();
registerWindowIpc();
registerPluginWindowIpc(currentWindow);
registerGeometry(currentWindow);
registerClipboardIpc();
registerLinkIpc();
registerTerminalIpc();
registerPanelsIpc((plugin, script) => pluginPanelRun(pluginsInForceNow(), plugin, script));
registerFilesIpc();
registerCheckoutsIpc();
declarePageScheme();
declarePluginScheme();

void app.whenReady().then(async () => {
  registerPageFrames();
  registerPluginScheme();
  registerPluginHost();
  registerLoadAgain();
  registerPluginCommand(currentWindow);
  registerPluginWindowsLeftOut();
  installAppMenu();
  // Feeds the macOS About item, which the app menu above provides for free.
  app.setAboutPanelOptions({ applicationName: 'Claude UI', applicationVersion: app.getVersion() });
  // One-time: rewrite pins/open-tabs/finished stored under conversation keys to stable session ids.
  // First-wins over the recency-sorted list, so a family's conversationId maps to its latest member.
  await migrateToSessionKeys(async () => {
    const conversationToId = new Map<string, string>();
    for (const s of await listSessions()) if (!conversationToId.has(s.conversationId)) conversationToId.set(s.conversationId, s.id);
    return conversationToId;
  });
  await installStatusHooks();
  await writeLauncher(commandBinDir, commandRequestsDir);
  // Before the Editor's main code can first read its data folder.
  await moveEditorData();
  registerStatusIpc(currentWindow);
  // A transcript is also where an interrupt, and work stopped from claude's task list, are written, which no hook reports.
  registerSessionsWatcher(currentWindow, (file) => void transcriptChanged(file));
  // A plugin's panel types once the plugins have first been read, so the first layout the window asks for already holds them.
  registerConfig(currentWindow, {
    read: async () => {
      await pluginsRead;
      return pluginTypes({ inForce: pluginsInForceNow(), leftOut: pluginsLeftOutNow(), off: pluginsSwitchedOffNow() });
    },
    folders: () => pluginListedFolders(pluginsInForceNow()),
  });
  registerLayoutState();
  // The plugins' kinds first, so the settings' first read checks the views by them.
  await pluginsRead;
  // Before the window opens, so it never reads what the move renames by its old name.
  await moveToFullNames(renamingFor(pluginsReadNow(), await bundledNeedsYou)).catch((error: unknown) => log('warn', 'settings', `what the settings and the app's data name of a plugin's was not renamed to full names, and will be tried again at the next launch: ${errorText(error)}`));
  // After the full names, whose move leaves the note's and the pin's names the app's; before the window, which reads the plugins' parts as it starts.
  await moveNotesData();
  await moveNoteNames().catch((error: unknown) => log('warn', 'settings', `the note's names in the settings and the app's data were not renamed to the notes plugin's, and will be tried again at the next launch: ${errorText(error)}`));
  await movePinsData();
  await movePinNames().catch((error: unknown) => log('warn', 'settings', `the pin's names in the settings and the app's data were not renamed to the pins plugin's, and will be tried again at the next launch: ${errorText(error)}`));
  await moveHistoryPins();
  await moveOlderCopyNames().catch((error: unknown) => log('warn', 'settings', `the older-copy mark's name in the settings and the app's data was not renamed to the history plugin's, and will be tried again at the next launch: ${errorText(error)}`));
  await moveSetAsideData();
  await moveSetAsideNames().catch((error: unknown) => log('warn', 'settings', `set aside's names in the settings and the app's data were not renamed to the set-aside plugin's, and will be tried again at the next launch: ${errorText(error)}`));
  await moveGroupsData();
  await moveGroupNames().catch((error: unknown) => log('warn', 'settings', `the groups' names in the settings and the app's data were not renamed to the groups plugin's, and will be tried again at the next launch: ${errorText(error)}`));
  await moveParentsData();
  await moveParentNames().catch((error: unknown) => log('warn', 'settings', `the pieces of work's names in the settings and the app's data were not renamed to the parents plugin's, and will be tried again at the next launch: ${errorText(error)}`));
  await moveTabsData();
  await moveTabNames().catch((error: unknown) => log('warn', 'settings', `the Close tab item's name in the settings was not renamed to the tabs plugin's, and will be tried again at the next launch: ${errorText(error)}`));
  await moveTabOpenNames().catch((error: unknown) => log('warn', 'settings', `is:working in the settings and the app's data was not renamed to the tabs plugin's field, and will be tried again at the next launch: ${errorText(error)}`));
  // The held links again, as the move may have renamed their kinds since the runs were first handed them.
  pluginsHeld(await getHeldLinks());
  // The app's types with those of the plugins in force, read again with them, so a plugin switched on or off brings or takes its types (`followPluginChanges` below tells the settings again).
  registerSettings(
    currentWindow,
    async () => withPluginTypes(await bundledNeedsYou, pluginsInForceNow()),
    () => bundledViews,
    () => ({
      inForce: pluginsInForceNow().map((plugin) => ({ name: plugin.name, title: plugin.manifest.title, options: plugin.manifest.options, code: plugin.manifest.window !== null })),
      leftOut: pluginsLeftOutNow(),
      out: pluginsOut({ leftOut: pluginsLeftOutNow(), off: pluginsSwitchedOffNow() }),
      views: { files: pluginsInForceNow().flatMap((plugin) => plugin.views.files), unread: pluginsInForceNow().flatMap((plugin) => plugin.views.unread) },
    }),
  );
  // The layout too, since a plugin switched on or off brings or takes its panel types, and a save from Settings is no change the folder's watch sees.
  followPluginChanges(() => {
    void tellPluginSessions();
    tellSettings();
    tellLayoutAgain();
    // A plugin switched off and on again starts afresh, its main code with it.
    letHostStart();
    tellEveryPage(null, 'plugins:windows-changed', pluginWindowsNow());
  });
  knowWhichSessionsExist(sessionsOnDisk);
  registerPanelData(currentWindow);
  registerPluginSessionData(currentWindow, () => pluginsInForceNow().map((plugin) => ({ name: plugin.name, fields: plugin.manifest.sessionFields.map((field) => sessionFieldOf(plugin.name, field)), holds: plugin.manifest.holds, sorts: plugin.manifest.sorts.map((sort) => sessionSortOf(plugin.name, sort, plugin.manifest.sessionFields)), groupings: plugin.manifest.groupings.map((grouping) => sessionGroupingOf(plugin.name, grouping)), nestings: plugin.manifest.nestings.map((nesting) => sessionNestingOf(plugin.name, nesting)) })));
  registerFolders();
  ipcMain.handle('plugins:links', () => pluginLinksNow());
  // A window not up yet when they change asks for them as it starts.
  onPluginLinks((links) => {
    const win = currentWindow();
    if (win && !win.isDestroyed()) win.webContents.send('plugins:changed', links);
  });
  // Before the window, so the answer is in hand by the time anyone can reach the maximize button.
  learnMaximizeInset();
  await createWindow();
  // Once there is a window to ask.
  await serveCommands(commandRequestsDir, answerPluginCommand).catch((error: unknown) => log('warn', 'command', `the claude-ui command will get no answer: ${errorText(error)}`));
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && !reopening) void reopen();
  });
  // Coming back to the app is when what a plugin asks of an outside service matters again.
  app.on('browser-window-focus', () => windowFocused());
});

/** How long past the kill grace a quit, or a window opened again, waits, for a SIGKILL sent at the end of it to land and be seen. */
const GONE_MARGIN_MS = 500;

/** Until every session and run that was stopped has gone, and never longer than the kill grace and a moment for its SIGKILL. */
function allGone(): Promise<void> {
  return untilGone(() => liveTerminals() + liveRuns() > 0, KILL_GRACE_MS + GONE_MARGIN_MS);
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
    return;
  }
  // macOS keeps the app running with no window, and a window opened again from the Dock starts afresh: its tabs come back from meta, and the ones that were running come back as `runningSessionsAtLaunch` says, started again when it says start.
  // So what ran in the closed window ends here as a quit ends it, rather than running on out of any window's reach until the app quits, beside a second copy the next window starts.
  // The window has gone by now, so nothing these exits do reaches the open and running tabs it kept in meta: the window opened again finds them as they were.
  terminateAll('the window closed');
  stopAllPanels();
});

/** A window being opened again on macOS, so a second click on the Dock during the wait opens no second one. */
let reopening = false;
/** Whether a window has been opened again on macOS since launch, whose sessions were ended by a window's close rather than the app's. */
let reopened = false;

/**
 * Open a window again on macOS once what the last one ran has gone, as a quit waits for it: the new window may start the sessions that were running afresh (`runningSessionsAtLaunch`), and before then would start each beside the one still on its way out.
 * Not during a quit, which closes windows rather than opening them.
 */
async function reopen(): Promise<void> {
  reopening = true;
  try {
    await allGone();
    if (quitting) return;
    reopened = true;
    await createWindow();
  } finally {
    reopening = false;
  }
}

// Give claude its time to leave before the app exits.
let quitting = false;
app.on('before-quit', (event) => {
  if (quitting) return;
  quitting = true;
  event.preventDefault();
  // Tell the renderer we're shutting down before killing terminals, so the tab-close it triggers for each dying pty doesn't persist an empty list of sessions held over the real one.
  const mainWindow = currentWindow();
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('app:quitting');
  // Where each panel's shell is, read before the sweep ends them, and kept as where its next shell starts.
  const folders = keepShellFolders(shellFolders());
  closeTerminals();
  closeRuns();
  // Until everything stopped has gone and the shells' folders are kept, and never longer than the kill grace and a moment for its SIGKILL: a fixed wait would have to be that long every time, where claude sessions alone have gone within about 1.5 s.
  // A folder write that has not landed by then costs its shells their last `cd`, and holds up nothing.
  // Then whatever the stops left behind in the app's own sessions is ended (`leftovers.ts`).
  // The quit line goes last, once everything else has had its budget, because it is what tells the next launch this one ended on purpose.
  void Promise.all([allGone(), Promise.race([folders, new Promise((resolve) => setTimeout(resolve, KILL_GRACE_MS + GONE_MARGIN_MS))])])
    .then(() => sweepLeftovers())
    .then(() => closeLog())
    .then(() => app.quit());
});
