import type { LeaveButton } from '@ortho-code/claude-ui-plugin-kit';
import type { TerminalAreaApi } from '@ortho-code/claude-ui-plugin-kit/app';
import { store } from '../../state/app';
import type { Asks } from '../contract';
import { guarded } from './guard';
import { hold } from './registry';
import { onPutBackFor } from './session-life';
import { leaveItemOf, leaveShortcut, sessionRuns } from './session-reads';
import { inMainOf, type WindowPlace } from './windows';

/** The terminal area as a plugin's API reaches it: the sessions held there and their tabs, its strip and its keyboard. */
type HeldArea = Pick<Asks, 'pressLeave' | 'closeTabs' | 'showSessionTab'> & {
  bringIntoView(): void;
  pressLeaveButton(id: string, choice: LeaveButton): void;
  setBars(bars: readonly { el: HTMLElement; edge: HTMLElement }[]): void;
  typing(): boolean;
  holdRuns(plugin: string, ids: readonly string[]): void;
  returnTo(answer: (project: string) => string | null): () => void;
};

/** The plugins holding a let-go of the sessions they hold, one each, for as long as they are loaded. */
const runsHeld = new Set<string>();

/** Hold sessions `ids` for plugin `name`, in place of what it held; the plugin going lets them go, held once however often it says. */
function holdFor(name: string, area: HeldArea, ids: readonly string[]): void {
  if (!runsHeld.has(name)) {
    runsHeld.add(name);
    hold(name, () => {
      runsHeld.delete(name);
      area.holdRuns(name, []);
    });
  }
  area.holdRuns(name, ids);
}

/** The plugins' bars in the terminal area's strip, by plugin: every one shows, ordered by the plugins' names. */
const bars = new Map<string, { el: HTMLElement; edge: HTMLElement }>();
/** The plugins holding a give-back of the strip, one each, for as long as they are loaded. */
const barHeld = new Set<string>();

/**
 * Put plugin `name`'s `bar` in the terminal area's strip, in place of the one it put there before, or take its bar out with null, the other plugins' bars staying.
 * The plugin going gives it back the same way, held once however often it sets a bar.
 */
function setBarFor(name: string, area: HeldArea, bar: { el: HTMLElement; edge: HTMLElement } | null): void {
  const show = (): void => area.setBars([...bars.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, each]) => each));
  bars.delete(name);
  if (bar !== null) bars.set(name, bar);
  show();
  if (bar === null || barHeld.has(name)) return;
  barHeld.add(name);
  hold(name, () => {
    barHeld.delete(name);
    bars.delete(name);
    show();
  });
}

/** How plugin `name` leaves the sessions held: what a tab's button and a menu's leave items do and draw, and their presses, which throw in a window of its own. */
function leavesOf(name: string, area: HeldArea, place: WindowPlace): Pick<TerminalAreaApi, 'tabButton' | 'pressTabButton' | 'leaveItem' | 'close'> {
  const inMain = inMainOf(name, place);
  return {
    tabButton: (id, choice) => leaveShortcut(id, choice),
    pressTabButton: (id, choice) => {
      inMain('a leave pressed');
      area.pressLeaveButton(id, choice);
    },
    leaveItem: (id, action) => {
      const item = leaveItemOf(id, action);
      return (
        item && {
          label: item.label,
          unavailable: item.unavailable,
          forces: item.forces,
          press: () => {
            inMain('a leave item pressed');
            area.pressLeave(id, action, item.mark);
          },
        }
      );
    },
    close: (ids) => {
      inMain('tabs closed');
      area.closeTabs(ids);
    },
  };
}

/** The terminal area as plugin `name` uses it, `app.terminalArea`: every registration held for the plugin, every callback guarded. */
export function terminalAreaOf(name: string, area: HeldArea, place: WindowPlace): TerminalAreaApi {
  const inMain = inMainOf(name, place);
  return {
    runs: sessionRuns,
    watch: (listener) => hold(name, store.watch(['sessionRuns'], () => guarded(name, 'a terminal area watch', listener))),
    hold: (ids) => {
      inMain('sessions held');
      holdFor(name, area, ids);
    },
    onPutBack: (listener) => {
      inMain('sessions put back');
      return onPutBackFor(name, listener);
    },
    // The tab is brought into view as every ask that opens a session does (`leavingFullScreen` in tree.ts).
    showTab: (id) => {
      area.bringIntoView();
      area.showSessionTab(id);
    },
    ...leavesOf(name, area, place),
    setBar: (bar) => {
      if (place.self !== 'main') throw new Error(`${name} puts a bar in a window of its own, which has no terminal area.`);
      setBarFor(name, area, bar);
    },
    typing: () => area.typing(),
    returnTo: (answer) => {
      if (place.self !== 'main') throw new Error(`${name} answers where a project returns to in a window of its own, which has no terminal area.`);
      return hold(name, area.returnTo((project) => guarded(name, 'its return-to answer', () => answer(project)) ?? null));
    },
  };
}
