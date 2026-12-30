import type { NudgeStatus } from '@ortho-code/claude-ui-plugin-kit/app';
import { element } from '../../../ui/dom';
import { store, type View } from '../../../state/app';
import { sessionNudge, strengthNow, visibleRuns } from '../../../state/views';
import { strongestNudge } from '../../../status/rollup';
import { builtinType, hostOf, tellRail } from '../builtin';
import './index.css';
import { areaFullScreen, drawer, paneEl, stepReader } from './pane';
import { transcriptReader } from './transcript-reader';

/**
 * THE TERMINAL AREA as a panel type: the strip of the plugins' bars over the terminals, with the transcript reader's bar beside them.
 * One pane for the run: built once, parked until the layout places it, and put back by every mount (`builtinType`), so a layout change that remounts its entry — a new id, an option — keeps a running session and its terminal as they were.
 * Each part builds its own markup as it loads — the pane with the terminals and the transcript reader's bar (pane.ts, session-runs.ts) — and this module puts them together; the strip above them holds the plugins' bars (`setBars`), the tabs' as the app ships.
 */
const terminalPane = element('section');
terminalPane.id = 'terminal-pane';
// The tab bar's end holds the full-screen button, beside the tabs rather than among them, so it stays put as they wrap.
const tabbarEnd = element('div', 'tabbar-end');
/** The strip above the pane: a row per plugin's bar with the line under it, the first row ending in the full-screen button, which stands alone with no bar. */
const strip = element('div', 'terminal-strip');
terminalPane.append(strip, paneEl);
setBars([]);

/** Show `bars` in the strip, one above the other in the order given, each in a row of its own with its line under it. */
export function setBars(bars: readonly { el: HTMLElement; edge: HTMLElement }[]): void {
  const rows = (bars.length === 0 ? [null] : bars).flatMap((bar, at) => {
    const row = element('div', 'tabbar-row');
    row.append(...(bar ? [bar.el] : []), ...(at === 0 ? [tabbarEnd] : []));
    return bar ? [row, bar.edge] : [row];
  });
  strip.replaceChildren(...rows);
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
