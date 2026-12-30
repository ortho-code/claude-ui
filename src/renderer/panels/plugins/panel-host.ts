import type { PanelHost as PluginPanelHost } from '@ortho-code/claude-ui-plugin-kit/app';
import type { PanelHost } from '../contract';

/** Every name of the host a plugin's panel is handed: a record, so one added to `PluginPanelHost` cannot be left out here. */
const NAMES: Record<keyof PluginPanelHost, true> = {
  where: true,
  prepare: true,
  data: true,
  keepData: true,
  keepSessionData: true,
  view: true,
  setViews: true,
  pickView: true,
  setTabs: true,
  setBusy: true,
  setEnd: true,
  setRefreshed: true,
  setStatus: true,
  setCount: true,
  setProblems: true,
  setNotes: true,
  setVacant: true,
  setFolder: true,
  startSession: true,
  linkedSessions: true,
  pickSession: true,
  fullScreenButton: true,
  setFullScreen: true,
  bringIntoView: true,
};

/** The host a plugin's panel is handed, of `host`, the tree's: its own part alone, so a plugin never comes to lean on a call the window API does not promise. */
export const pluginHostOf = (host: PanelHost): PluginPanelHost => Object.fromEntries(Object.entries(host).filter(([name]) => Object.hasOwn(NAMES, name))) as unknown as PluginPanelHost;
