// What a plugin's window code is handed and has the shape of, as types: the app hands it the API at run time.
// Beside them, the app's own helpers a plugin's window code bundles, so it draws on the same code as the app rather than a copy: its store, its watch of a working tree, and its reads of a checkout's changes.
// The window's own declarations come with them, so a plugin type-checks against them whatever its own tsconfig's libraries.
/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// eslint-disable-next-line @typescript-eslint/triple-slash-reference -- css.d.ts declares a wildcard module, which only a script can, and a script cannot be imported.
/// <reference path="../../../../src/renderer/css.d.ts" />
// eslint-disable-next-line @typescript-eslint/triple-slash-reference -- a plugin's program holds these types only, so the global it augments comes along by this reference.
/// <reference path="../../../../src/renderer/window.d.ts" />
export type { AppApi, DrawerApi, MainApi, MountedWindowPanel, OpenApi, PluginWindowModule, SessionInfo, SessionOnShow, SessionsApi, WindowPanelHost, WindowPanelType, WindowsApi } from '../../../../src/renderer/panels/plugins/app-api';
export type { LookKit } from '../../../../src/renderer/panels/plugins/look';
export type { DrawerEntry, PanelTab, PanelTabs } from '../../../../src/renderer/panels/contract';
export type { MenuItem } from '../../../../src/renderer/ui/menu';
export { createStore, type Store } from '../../../../src/renderer/state/store';
export { POLL_MS, TreeWatch, type TreeWatchHooks } from '../../../../src/renderer/panels/tree-watch';
export type { Watched } from '../../../../src/renderer/panels/run';
export { CheckoutReads, type ChangesBridge, type ChangesRead } from '../../../../src/renderer/panels/checkout-reads';
