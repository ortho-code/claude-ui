import { contextBridge, ipcRenderer } from 'electron';
import type { ClaudeUiApi, ScheduledTask } from '../shared/types';
import type { PluginAsk } from '../shared/command';
import type { LayoutReport, PanelData, PanelRunEvent } from '../shared/panels';
import type { SettingsView } from '../shared/config/settings';
import type { NeedsYouRegistry } from '../shared/status/needs-you';
import type { Openable } from '../shared/opening';
import type { PluginWindowFrom, PluginWindowInfo } from '../shared/plugins/windows';
import type { ViewDef } from '../shared/views/view';
import type { PluginLinks } from '../shared/plugins/stored-link';
import type { PluginSessions } from '../shared/plugins/session-data';
import type { DiffSummaryRead } from '../shared/diff/types';
import { PLUGIN_MAIN_MESSAGE, type PluginWindow } from '../shared/plugins/window';

const api: ClaudeUiApi = {
  listSessions: () => ipcRenderer.invoke('sessions:list'),
  worktreeExists: (repoRoot, name) => ipcRenderer.invoke('sessions:worktreeExists', repoRoot, name),
  onSessionsChanged: (callback) => ipcRenderer.on('sessions:changed', () => callback()),
  onQuitting: (callback) => ipcRenderer.on('app:quitting', () => callback()),
  onClaudeMissing: (callback) => ipcRenderer.on('app:claude-missing', () => callback()),
  getFinished: () => ipcRenderer.invoke('meta:getFinished'),
  finish: (ids) => ipcRenderer.invoke('meta:finish', ids),
  unfinish: (ids, by) => ipcRenderer.invoke('meta:unfinish', ids, by),
  deleteSession: (id) => ipcRenderer.invoke('sessions:delete', id),
  getHeldSessions: () => ipcRenderer.invoke('meta:getHeldSessions'),
  setHeldSessions: (ids, running) => ipcRenderer.send('meta:setHeldSessions', ids, running),
  getRunningSessions: () => ipcRenderer.invoke('meta:getRunningSessions'),
  getNeedsYou: () => ipcRenderer.invoke('meta:getNeedsYou'),
  getNeedsYouTypes: () => ipcRenderer.invoke('needsYou:types'),
  onNeedsYouTypes: (callback) => ipcRenderer.on('needsYou:changed', (_event, registry: NeedsYouRegistry) => callback(registry)),
  getViews: () => ipcRenderer.invoke('views:inForce'),
  onViews: (callback) => ipcRenderer.on('views:changed', (_event, views: ViewDef[]) => callback(views)),
  getPluginLinks: () => ipcRenderer.invoke('plugins:links'),
  onPluginLinks: (callback) => ipcRenderer.on('plugins:changed', (_event, links: PluginLinks[]) => callback(links)),
  getPluginSessions: () => ipcRenderer.invoke('pluginSessions:all'),
  keepPluginSession: (plugin, session, data) => ipcRenderer.invoke('pluginSessions:keep', plugin, session, data),
  keepPluginData: (plugin, data) => ipcRenderer.invoke('pluginSessions:keepOwn', plugin, data),
  recordDecided: (act, ids, by) => ipcRenderer.send('usage:decided', act, ids, by),
  onPluginSessions: (callback) => ipcRenderer.on('pluginSessions:changed', (_event, told: PluginSessions) => callback(told)),
  getPluginWindows: () => ipcRenderer.invoke('plugins:windows'),
  onPluginWindows: (callback) => ipcRenderer.on('plugins:windows-changed', (_event, windows: PluginWindow[]) => callback(windows)),
  openPluginMain: (name) => ipcRenderer.send('plugins:main', name),
  openPluginWindow: (plugin, title, data) => ipcRenderer.invoke('pluginWindows:open', plugin, title, data),
  pluginWindowSelf: () => ipcRenderer.invoke('pluginWindows:self'),
  pluginWindowList: (plugin) => ipcRenderer.invoke('pluginWindows:list', plugin),
  onPluginWindowList: (callback) => ipcRenderer.on('pluginWindows:changed', (_event, plugin: string, windows: PluginWindowInfo[]) => callback(plugin, windows)),
  sendPluginWindow: (plugin, to, message) => ipcRenderer.send('pluginWindows:send', plugin, to, message),
  onPluginWindowMessage: (callback) => ipcRenderer.on('pluginWindows:message', (_event, plugin: string, from: PluginWindowFrom, message: unknown) => callback(plugin, from, message)),
  raisePluginWindow: (plugin, id) => ipcRenderer.send('pluginWindows:raise', plugin, id),
  setPluginWindowTitle: (title) => ipcRenderer.send('pluginWindows:title', title),
  pluginWindowAt: (plugin, x, y) => ipcRenderer.invoke('pluginWindows:at', plugin, x, y),
  openInMainWindow: (thing) => ipcRenderer.send('pluginWindows:openInMain', thing),
  onOpenInMainWindow: (callback) => ipcRenderer.on('pluginWindows:openInMain', (_event, thing: Openable) => callback(thing)),
  getPluginWindowsLeftOut: () => ipcRenderer.invoke('plugins:windows-left-out'),
  loadPluginAgain: (name) => ipcRenderer.invoke('plugins:load-again', name),
  onLoadPluginAgain: (callback) => ipcRenderer.on('plugins:loading-again', (_event, name: string, windows: PluginWindow[]) => callback(name, windows)),
  onPluginAsk: (callback) => ipcRenderer.on('plugins:ask', (_event, ask: PluginAsk) => callback(ask)),
  answerPluginAsk: (id, answer) => ipcRenderer.send('plugins:asked', id, answer),
  onPluginMainStopped: (callback) => ipcRenderer.on('plugins:main-stopped', (_event, name: string, reason: string) => callback(name, reason)),
  settleNeedsYouTypes: (types) => ipcRenderer.send('meta:settleNeedsYouTypes', types),
  resolveNeedsYou: (resolved) => ipcRenderer.send('meta:resolveNeedsYou', resolved),
  settleNeedsYouOf: (ids, type, by) => ipcRenderer.send('meta:settleNeedsYouOf', ids, type, by),
  markNeedsYou: (ids, reasons) => ipcRenderer.send('meta:markNeedsYou', ids, reasons),
  clearNeedsYou: (id, by) => ipcRenderer.send('meta:clearNeedsYou', id, by),
  restoreNeedsYou: (id, reasons) => ipcRenderer.send('meta:restoreNeedsYou', id, reasons),
  getNeedsYouSeen: () => ipcRenderer.invoke('meta:getNeedsYouSeen'),
  setNeedsYouSeen: (seen) => ipcRenderer.send('meta:setNeedsYouSeen', seen),
  holdSessionLink: (id, kind, url) => ipcRenderer.send('meta:holdSessionLink', id, kind, url),
  getLastClosed: () => ipcRenderer.invoke('app:lastClosed'),
  getScheduledWhenStopped: () => ipcRenderer.invoke('meta:getScheduledWhenStopped'),
  setScheduledWhenStopped: (bySession) => ipcRenderer.send('meta:setScheduledWhenStopped', bySession),
  getActiveSession: () => ipcRenderer.invoke('meta:getActiveSession'),
  setActiveSession: (id) => ipcRenderer.send('meta:setActiveSession', id),
  getActiveProject: () => ipcRenderer.invoke('meta:getActiveProject'),
  setActiveProject: (folder) => ipcRenderer.send('meta:setActiveProject', folder),
  getUiState: () => ipcRenderer.invoke('meta:getUiState'),
  setUiState: (state) => ipcRenderer.send('meta:setUiState', state),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (change) => ipcRenderer.invoke('settings:set', change),
  onSettingsChanged: (callback) => ipcRenderer.on('settings:changed', (_event, view: SettingsView) => callback(view)),
  getWindowChrome: () => ipcRenderer.invoke('window:chrome'),
  isWsl: () => ipcRenderer.invoke('app:wsl'),
  copiedFiles: () => ipcRenderer.invoke('clipboard:copiedFiles'),
  windowsPath: (path) => ipcRenderer.invoke('path:windows', path),
  minimizeWindow: () => ipcRenderer.send('window:minimize'),
  toggleMaximizeWindow: () => ipcRenderer.send('window:toggleMaximize'),
  closeWindow: () => ipcRenderer.send('window:close'),
  startWindowResize: (edge, pointer) => ipcRenderer.send('window:resizeStart', edge, pointer),
  resizeWindowBy: (dx, dy) => ipcRenderer.send('window:resizeBy', dx, dy),
  endWindowResize: () => ipcRenderer.send('window:resizeEnd'),
  onWindowMaximized: (handler) => ipcRenderer.on('window:maximized', (_event, maximized: boolean) => handler(maximized)),
  getProjectNames: () => ipcRenderer.invoke('meta:getProjectNames'),
  setProjectName: (repoRoot, name) => ipcRenderer.invoke('meta:setProjectName', repoRoot, name),
  recordClear: (from, to, title) => ipcRenderer.invoke('meta:recordClear', from, to, title),
  getProjectOrder: () => ipcRenderer.invoke('meta:getProjectOrder'),
  seedProjectOrder: (roots) => ipcRenderer.invoke('meta:seedProjectOrder', roots),
  moveProject: (repoRoot, move, shown) => ipcRenderer.invoke('meta:moveProject', repoRoot, move, shown),
  pickFolder: () => ipcRenderer.invoke('dialog:pickFolder'),
  openExternal: (url) => ipcRenderer.send('shell:openExternal', url),
  onOpenFailed: (callback) => ipcRenderer.on('shell:openFailed', (_event, url: string, problem: string) => callback(url, problem)),
  getAllStatuses: () => ipcRenderer.invoke('status:getAll'),
  onSessionStatus: (callback) =>
    ipcRenderer.on('session:status', (_event, id: string, status: string, tab: string, event: string, background?: string[], prompt?: string, source?: string) => callback(id, status, tab, event, background, prompt, source)),
  onSessionStart: (callback) =>
    ipcRenderer.on('session:start', (_event, id: string, tab: string, source: string) => callback(id, tab, source)),
  onSessionModel: (callback) =>
    ipcRenderer.on('session:model', (_event, id: string, model: string) => callback(id, model)),
  onSessionScheduled: (callback) =>
    ipcRenderer.on('session:scheduled', (_event, id: string, tasks: ScheduledTask[]) => callback(id, tasks)),
  clearStatus: (id) => ipcRenderer.send('status:clear', id),
  startTerminal: (cwd, launch) => ipcRenderer.invoke('terminal:start', cwd, launch),
  startShell: (cwd, context, owner) => ipcRenderer.invoke('terminal:startShell', cwd, context, owner),
  terminalForeground: (id) => ipcRenderer.invoke('terminal:foreground', id),
  onTerminalData: (callback) =>
    ipcRenderer.on('terminal:data', (_event, id: number, data: string) => callback(id, data)),
  onTerminalExit: (callback) =>
    ipcRenderer.on('terminal:exit', (_event, id: number, exitCode: number, signal: number) => callback(id, exitCode, signal)),
  sendTerminalInput: (id, data) => ipcRenderer.send('terminal:input', id, data),
  resizeTerminal: (id, cols, rows) => ipcRenderer.send('terminal:resize', id, cols, rows),
  killTerminal: (id) => ipcRenderer.send('terminal:kill', id),
  closeTerminal: (id, thirdPress) => ipcRenderer.send('terminal:close', id, thirdPress),
  getLayout: () => ipcRenderer.invoke('config:getLayout'),
  checkPath: (value, base, must) => ipcRenderer.invoke('config:checkPath', value, base, must),
  onLayoutChanged: (callback) => ipcRenderer.on('config:changed', (_event, report: LayoutReport) => callback(report)),
  setLayoutState: (changes) => ipcRenderer.invoke('config:setLayoutState', changes),
  moveLayoutState: (nodes) => ipcRenderer.invoke('config:moveLayoutState', nodes),
  runPanel: (request) => ipcRenderer.send('panel:run', request),
  stopPanel: (entryId) => ipcRenderer.send('panel:stop', entryId),
  onPanelRun: (callback) =>
    ipcRenderer.on('panel:run', (_event, entryId: string, token: string, event: PanelRunEvent) =>
      callback(entryId, token, event),
    ),
  panelTree: (dir) => ipcRenderer.invoke('panel:tree', dir),
  getPanelData: (entryId) => ipcRenderer.invoke('panelData:get', entryId),
  setPanelShells: (entryId, shells) => ipcRenderer.invoke('panelData:setShells', entryId, shells),
  linkPanelSession: (entryId, sessionId, link, filed) => ipcRenderer.invoke('panelData:link', entryId, sessionId, link, filed),
  onPanelDataChanged: (callback) => ipcRenderer.on('panelData:changed', (_event, entryId: string, data: PanelData) => callback(entryId, data)),
  resolvePaths: (dir, candidates) => ipcRenderer.invoke('files:resolve', dir, candidates),
  pageFrame: (session, url) => ipcRenderer.invoke('pages:frame', session, url),
  followCheckout: (id, root, question) => ipcRenderer.send('checkouts:follow', id, root, question),
  unfollowCheckout: (id) => ipcRenderer.send('checkouts:unfollow', id),
  readCheckout: (dir, question) => ipcRenderer.invoke('checkouts:read', dir, question),
  onCheckoutRead: (callback) => ipcRenderer.on('checkouts:read', (_event, id: number, read: DiffSummaryRead) => callback(id, read)),
  keepPanelEntry: (entryId, entry) => ipcRenderer.invoke('panelData:keepEntry', entryId, entry),
  keepPanelSession: (entryId, session, data) => ipcRenderer.invoke('panelData:keepSession', entryId, session, data),
  getFolders: () => ipcRenderer.invoke('folders:get'),
  openFolder: (name) => ipcRenderer.send('folder:open', name),
  log: (level, area, message) => ipcRenderer.send('log:write', level, area, message),
};

contextBridge.exposeInMainWorld('claudeUi', api);

// A plugin's main-side port, handed on to the page as a message, the one way a port reaches it past the context bridge.
// The page's own postMessage: main and the preload compile without the DOM's types.
const page = globalThis as unknown as { postMessage(message: unknown, origin: string, ports: unknown[]): void };
ipcRenderer.on('plugins:main-port', (event, name: string) => page.postMessage({ [PLUGIN_MAIN_MESSAGE]: name }, '*', event.ports));
