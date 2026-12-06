import { referenceKey } from '../../shared/sessions/prs';
import type { NudgeStatus } from './rollup';
import { isNeeds, showsRead } from './shown';
import { setAsideLabel, stateLines, type LinkWords, type StateLine } from './state-lines';
import { linkReadings } from '../links/reading';
import { lookClass, lookOf } from './looks';
import type { View } from '../state/app';
import { canMarkRead, toggleAck } from '../state/statuses';
import { dotStatus, mutedNeedsYou, shownRead, strengthNow, tabDot, tabWith } from '../state/views';
import { setTooltip } from '../ui/tooltip';

/** The status dots: a session's own, as the sidebar row, the tab and a list panel's row draw it, and a roll-up's, which stands for many; their shape is base.css's `.nudge`, and each state's look is a class the looks' stylesheet draws (looks.ts). */

/**
 * The classes a state draws with: a needs-you reason's `needs` and any other state its own, then its look's.
 * On anything but a dot they give only the look's colour, `--look`, a reason of a type without a look of its own taking needs-you's through `needs` (looks.ts).
 */
export function stateClass(state: string): string {
  const look = lookOf(state);
  return `${isNeeds(state) ? 'needs' : state}${look === null ? '' : ` ${lookClass(look)}`}`;
}

/** A session's dot: hollow with nothing to report, dimmed once read, and a control where `clickable` (a click marks it read, `ackOnClick`). */
export function sessionDotClass(status: string | null | undefined, acked: boolean, clickable = false): string {
  return `nudge single${clickable ? ' clickable' : ''}${status ? ` ${stateClass(status)}${showsRead(status, acked) ? ' acked' : ''}` : ''}`;
}

/** A roll-up's dot, or a panel's: the strongest state under it, or nothing at all, since it has no quiet state of its own; a panel's `needs` is the needs-you mark's. */
export function badgeClass(badge: NudgeStatus | 'needs' | 'failed'): string {
  return badge ? `nudge ${stateClass(badge)}` : 'nudge';
}

/**
 * Paint a session's dot, from what it shows (`dotStatus`) and whether it is marked read, on every surface that draws one as a control.
 * It is a control only where a click marks something, ready, waiting and needs and not finished (`canMarkRead`, the rule the click and the menu's Mark as read follow too); any other dot is no control, and a click on it goes to what holds it, such as a busy session's row in a panel, which takes you to it.
 */
export function applyStatus(dot: HTMLElement, id: string, view: LinesView & View<'finished'>): void {
  const shown = dotStatus(id, view);
  dot.className = sessionDotClass(shown, shownRead(id, shown, view), canMarkRead(id, view));
  setTooltip(dot, statusText(id, view));
}

/** What a session's state lines are read from: its dot's states, the titles of the PRs its reasons name, and the labels of the plugins' links. */
export type LinesView = View<'statuses' | 'backgroundTasks' | 'acked' | 'needsYou' | 'setAside' | 'tabs' | 'settings' | 'needsYouTypes' | 'prNames' | 'pluginLinks'>;

/** What a reason's line names its link and its change by, from `view`: a PR's title where `titled`, what a kind calls one link as its reading draws it, a link's label as the store holds it, and what a type says. */
function linkWordsOf(view: LinesView, titled: boolean): LinkWords {
  return {
    title: (reference) => (titled ? view.prNames.get(referenceKey(reference))?.title : undefined),
    one: (kind) => linkReadings().find((reading) => reading.kind === kind)?.drawing.one,
    label: (link) => {
      for (const links of view.pluginLinks.byKind.get(link.kind)?.values() ?? []) {
        const found = links.find((each) => each.key === link.key);
        if (found) return found.label;
      }
      return undefined;
    },
    says: (type) => {
      const found = view.needsYouTypes.types.find((each) => each.id === type);
      return found?.says ?? found?.label ?? type;
    },
  };
}

/** Every state a session's dot can show, a line each, in the strength order (`stateLines`), each reason led with "Needs you — " where `reasonsLed`, and a PR named with its title where `titled`. */
function linesOf(id: string, view: LinesView, reasonsLed = true, titled = true): (StateLine & { read: boolean })[] {
  const tab = tabWith(id, view);
  return stateLines(
    {
      tab: tab && tabDot(tab),
      status: view.statuses.get(id),
      background: view.backgroundTasks.get(id) ?? [],
      reasons: view.needsYou.get(id) ?? [],
      acked: view.acked.has(id),
      muted: mutedNeedsYou(view).has(id),
    },
    strengthNow(view),
    linkWordsOf(view, titled),
    reasonsLed,
  );
}

/**
 * Every state a session is in, a line each, for a row that lists them under its title in a section whose heading says why it is there: its dot's lines without "Needs you — " before a reason and a PR by its number alone, whose title its row's tooltip has, then its set-aside mark; a line is read where the tooltip marks it so.
 */
export function rowStateLines(id: string, view: LinesView & View<'setAside'>): { text: string; read: boolean }[] {
  const setAside = view.setAside.get(id);
  return [...linesOf(id, view, false, false).map(({ text, read }) => ({ text, read })), ...(setAside ? [{ text: setAsideLabel(setAside), read: false }] : [])];
}

/** What a session's dot says, as its tooltip: every state it is in, the one it shows first; null for nothing to report. */
export function statusText(id: string, view: LinesView): string | null {
  const lines = linesOf(id, view);
  return lines.length === 0 ? null : lines.map((line) => line.text).join('\n');
}

/**
 * Every state a session is in, each with its dot, for its menu's header: the lines of its dot's tooltip (`statusText`), in the same order, where its one dot shows only the first.
 * The read mark dims the state the dot shows, as it dims the dot, and a needs-you mark its set-aside mark mutes is dimmed wherever it is.
 */
export function statusLines(id: string, view: LinesView): { text: string; dot: string }[] {
  return linesOf(id, view).map(({ text, state, read }) => ({ text, dot: sessionDotClass(state, read) }));
}

/**
 * Make a status dot mute its session when clicked, wherever that dot is drawn.
 *
 * The gesture is "click the status dot", and it has to mean the same thing on every surface that draws one — the sidebar row, the tab and a list panel's row naming a session — so it is one helper rather than copies of the same four lines.
 * `stopPropagation` is the load-bearing part where a dot sits inside something clickable that does something else, such as a tab that switches to its session, since muting must not also do that.
 * The id arrives as a thunk because the sidebar's rows are REUSED across renders: the row knows its key, and which session that key holds is only true at the moment of the click.
 */
export function ackOnClick(dot: HTMLElement, sessionId: () => string | null): void {
  dot.addEventListener('click', (event) => {
    // A dot painted as no control, one with nothing to mark (`applyStatus`), leaves the click to what holds it.
    if (!dot.classList.contains('clickable')) return;
    event.stopPropagation();
    const id = sessionId();
    if (id) toggleAck(id);
  });
}
