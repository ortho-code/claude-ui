import type { PluginDataApi } from '../../plugins/app-api';

/**
 * The tabs' data, seeded once from what `meta.json` kept for them while they were the app's: the open sessions in the bar's order, the tab each project returns to and the bar's fold, where the tabs have no data yet.
 * `meta.json` keeps them for a build from before: the open tabs as the app still writes them, the fold as it was read, and `activeSessionByProject` with no entry added since, though main drops one whose tab closes.
 */
export async function seedTabsData(data: PluginDataApi): Promise<void> {
  if (data.get() !== undefined) return;
  const [open, returnTo, ui] = await Promise.all([window.claudeUi.getOpenSessions(), window.claudeUi.getActiveSessionByProject(), window.claudeUi.getUiState()]);
  await data.keep({ open, returnTo, expanded: ui.tabBarExpanded });
}
