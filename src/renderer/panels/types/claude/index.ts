import { element } from '../../../ui/dom';
import { store, type View } from '../../../state/app';
import { sessionNudge, strengthNow, visibleRuns } from '../../../state/views';
import { strongestNudge, type NudgeStatus } from '../../../status/rollup';
import { builtinType, hostOf, tellRail } from '../builtin';
import './index.css';
import { areaFullScreen, drawer, paneEl, stepReader } from './pane';
import { transcriptReader } from './transcript-reader';

/**
 * THE TERMINAL AREA as a panel type: the tab bar over the terminals, on a line that folds it, with the transcript reader's bar beside them.
 * One pane for the run: built once, parked until the layout places it, and put back by every mount (`builtinType`), so a layout change that remounts its entry — a new id, an option — keeps a running session and its terminal as they were.
 * Each part builds its own markup as it loads — the pane with the terminals and the transcript reader's bar (pane.ts, session-runs.ts) — and this module puts them together; the tab bar and its line are the tabs' (tabs/bar.ts), which put them in the strip (`setAppBar`).
 */
const terminalPane = element('section');
terminalPane.id = 'terminal-pane';
// The tab bar's end holds the full-screen button, beside the tabs rather than among them, so it stays put as they wrap.
const tabbarEnd = element('div', 'tabbar-end');
const tabbarRow = element('div', 'tabbar-row');
/** The strip's bar while none is set: nothing, and no line under it. */
const noBar = { el: element('div'), edge: element('div') };
noBar.edge.hidden = true;
tabbarRow.append(noBar.el, tabbarEnd);
terminalPane.append(tabbarRow, noBar.edge, paneEl);

/** The strip's own bar, the tabs' (tabs/bar.ts), which a plugin's bar gives the strip back to. */
let appBar: { el: HTMLElement; edge: HTMLElement } = noBar;
/** The bar and its edge on show in the terminal area's strip: the app's own unless a plugin put one in their place. */
let barShown: { el: HTMLElement; edge: HTMLElement } = noBar;

function showBar(next: { el: HTMLElement; edge: HTMLElement }): void {
  tabbarRow.replaceChildren(next.el, tabbarEnd);
  barShown.edge.replaceWith(next.edge);
  barShown = next;
}

/** Put a plugin's bar and its edge in the strip above the pane, in place of the app's own, or give the strip back to it with null; the full-screen button stays at the strip's end. */
export function setBar(bar: { el: HTMLElement; edge: HTMLElement } | null): void {
  showBar(bar ?? appBar);
}

/** Make `bar` the strip's own, the one a plugin's bar gives it back to, shown at once unless a plugin's is in its place. */
export function setAppBar(bar: { el: HTMLElement; edge: HTMLElement } | null): void {
  const wasShown = barShown === appBar;
  appBar = bar ?? noBar;
  if (wasShown) showBar(appBar);
}
document.getElementById('parked')!.append(terminalPane);
drawer.coverWhenFull(terminalPane);

export const claudeType = builtinType('claude', terminalPane, 'Claude', 'claude', { fullScreenSlot: tabbarEnd, buttonSize: 'compact', fullScreenChanged: areaFullScreen }, () => railStatus(store.get()));

// Ctrl+Shift+↑ / ↓ step through the transcript reader (`stepReader`) while anything in the terminal area has focus, the tab bar included; with none registered they go on to claude.
// Caught on the window, before xterm, which would otherwise send them to claude as keys.
// App shortcuts take Ctrl+Shift, since a bare Ctrl+letter belongs to the terminal.
window.addEventListener(
  'keydown',
  (event) => {
    const up = event.key === 'ArrowUp';
    if ((!up && event.key !== 'ArrowDown') || !event.ctrlKey || !event.shiftKey || event.altKey || event.metaKey) return;
    const view = transcriptReader();
    if (!view || store.get().onShow === null || !terminalPane.contains(document.activeElement)) return;
    event.preventDefault();
    event.stopPropagation();
    stepReader(view, up);
  },
  true,
);

/** What the terminal area's rail icon says while it is folded or behind another panel: waiting while a tab on show waits for you, else needs while one is marked as needing you, by the roll-up's rule, so a tab marked read counts as nothing. */
function railStatus(view: View<'activeProject' | 'sessionRuns' | 'statuses' | 'acked' | 'needsYou' | 'pluginSessionData' | 'pluginHolds' | 'settings' | 'needsYouTypes'>): NudgeStatus {
  return strongestNudge(
    visibleRuns(view).map((tab) => sessionNudge(tab.session.id, view)),
    strengthNow(view),
  );
}

/** The rail icon follows the tabs and their statuses: a watcher the terminal area registers (watch.ts). */
export function railStatusFollowsTabs(view: View<'activeProject' | 'sessionRuns' | 'statuses' | 'acked' | 'needsYou' | 'pluginSessionData' | 'pluginHolds' | 'settings' | 'needsYouTypes'>): void {
  tellRail(hostOf('claude'), railStatus(view));
}
