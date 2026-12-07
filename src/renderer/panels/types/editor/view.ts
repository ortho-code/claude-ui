import { tabTooltipOf } from '../../../../shared/editor/refs';
import type { EditorUi } from '../../../../shared/types';
import { closed, movedAcross, NO_TABS, type EditorGroup, type EditorTab } from '../../../rules/editor-tabs';
import { changeEditorTabs, detachedFileOf, editorSetKey, editorTabsOnShow } from '../../../state/editor-tabs';
import { store } from '../../../state/app';
import { element } from '../../../ui/dom';
import type { MenuItem } from '../../../ui/menu';
import { closeIcon } from '../../../ui/svg';
import { setTooltip } from '../../../ui/tooltip';
import { drawDockButton } from '../../headers';
import { EditorSetView, type ShownSet } from './set-view';
import { changeGroup } from './group';
import { moveToWindow, windowMoves } from './window-moves';

/** The head's close button's label and tooltip. */
const CLOSE_ALL = 'Close all files';

const picks = (): EditorUi => store.get().editorUi;

/** The set of the tab on show, in the store. */
const SET_ON_SHOW: ShownSet = {
  current: () => ({ key: editorSetKey(), set: editorTabsOnShow() }),
  change: changeEditorTabs,
  picks,
  pick: (change) => store.set({ editorUi: { ...picks(), ...change } }),
  moves,
  tooltipOf: (tab) => tabTooltipOf(tab.ref),
  droppedOutside: (tab, at) => void dropOnWindow(tab, at),
};

/** A tab let go of at `at` over an Editor window moves there, as Move to the window showing ‹its file› does, unless the session tab on show changed meanwhile; anywhere else it stays. */
async function dropOnWindow(tab: EditorTab, at: { x: number; y: number }): Promise<void> {
  const owner = editorSetKey();
  const under = await window.claudeUi.windowAt(at.x, at.y);
  if (typeof under === 'number' && editorSetKey() === owner) moveToWindow(detachedFileOf(tab.ref), under, () => changeGroup(SET_ON_SHOW, tab.key, (each) => closed(each, tab.key)));
}

/**
 * Move to the other side unless the tab is alone in an Editor that is not split (a side's only tab moved ends the split), then the moves to an Editor window of its own (`windowMoves`), which take the tab out of the Editor, as a move to the other side does.
 */
function moves(tab: EditorTab, group: EditorGroup, split: boolean): MenuItem[] {
  return [
    ...(split || group.tabs.length > 1 ? [{ label: 'Move to the other side', onSelect: () => changeEditorTabs((set) => movedAcross(set, tab.key)) }] : []),
    ...windowMoves(detachedFileOf(tab.ref), store.get().editorWindows, () => changeGroup(SET_ON_SHOW, tab.key, (each) => closed(each, tab.key))),
  ];
}

/**
 * THE EDITOR'S VIEW, one for the window: the files open for the tab on show, drawn as a set (set-view.ts), with the Editor's own buttons at the end of the last group's head.
 * Built apart from the layout, so it can be shown in the drawer over the terminal area or docked in the Editor panel (controller.ts places it); it reads the same wherever it is.
 * What is open lives in the store, one set per session, so a switch of session tabs, a move between drawer and dock, or a layout change draws it again from there.
 * How a diff is drawn (the view, whitespace, Changes only) is the window's `editorUi`, kept for the next launch.
 */
export class EditorView {
  private readonly set = new EditorSetView(SET_ON_SHOW, () => this.controls());
  readonly el = this.set.el;
  /** Docks the Editor beside the terminal, or puts it back in the drawer, its icon saying which, as the full-screen button's does; there only while the layout has an Editor panel to dock in. */
  private readonly dockButton = element('button', 'icon-btn compact editor-dock');
  /** Closes every file of the tab on show at once, docked or in the drawer, where Esc and a press on claude only close the drawer and keep them. */
  private readonly closeButton = element('button', 'icon-btn compact editor-close');
  /** The full-screen button placed before Close all files: the docked Editor panel's while it is docked, else the drawer's. */
  private fullScreen: HTMLButtonElement | null = null;

  /** `putInSight` brings the Editor into view where it stands, docked or in the drawer, for a file just opened in it. */
  constructor(private readonly putInSight: () => void) {
    this.dockButton.type = 'button';
    this.dockButton.addEventListener('click', () => this.toggleDock());
    this.closeButton.type = 'button';
    this.closeButton.innerHTML = closeIcon(14);
    this.closeButton.setAttribute('aria-label', CLOSE_ALL);
    setTooltip(this.closeButton, CLOSE_ALL);
    this.closeButton.addEventListener('click', () => changeEditorTabs(() => NO_TABS));
    // Esc closes the drawer it is in, as it closes the history; docked, there is nothing to close.
    this.el.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || event.ctrlKey || event.shiftKey || event.altKey || event.metaKey || picks().docked) return;
      event.preventDefault();
      store.set({ editorDrawer: false });
    });
    store.watch(['editorTabs', 'tabs', 'activeTab', 'editorAsked'], () => {
      this.draw();
      this.reveal();
    });
    store.watch(['editorUi', 'editorDock'], (view, before) => {
      this.set.redrawDocs(view.editorUi.ignoreWs !== before.editorUi.ignoreWs);
      this.drawHead();
    });
    this.draw();
  }

  /** Place a full-screen button before Close all files, the docked panel's or the drawer's, or take it out with null; the same button again leaves it where it is, so a press on it survives the draw its own press starts. */
  setFullScreenButton(button: HTMLButtonElement | null): void {
    if (button === this.fullScreen) return;
    this.fullScreen?.remove();
    this.fullScreen = button;
    this.set.holdControls();
  }

  /** The Editor's own buttons, in their order in the last group's head; Close all files stays the last. */
  private controls(): HTMLElement[] {
    return [this.dockButton, ...(this.fullScreen ? [this.fullScreen] : []), this.closeButton];
  }

  /** Dock it, or put it back in the drawer, which it then opens in; docked, the drawer is closed, so it does not open on its own if the panel it docks in goes. */
  private toggleDock(): void {
    const docked = !picks().docked;
    store.set({ editorUi: { ...picks(), docked }, editorDrawer: !docked });
  }

  /** Give the keys to the file on show, so `j` and `k` step through it at once. */
  focus(): void {
    this.set.focus();
  }

  /** The view may have come into sight: each file on show brings a spot asked for meanwhile into sight. */
  shown(): void {
    this.set.shown();
  }

  private drawHead(): void {
    const { editorDock, editorUi } = store.get();
    this.dockButton.hidden = !editorDock;
    drawDockButton(this.dockButton, editorUi.docked);
  }

  private draw(): void {
    this.drawHead();
    this.set.draw();
  }

  /** Put a file just opened in sight, hand a spot asked to be brought into sight to the tab on show when it is the tab it was asked for, and clear the ask, so it is taken once. */
  private reveal(): void {
    const asked = store.get().editorAsked;
    if (!asked) return;
    store.set({ editorAsked: null });
    this.putInSight();
    if (asked.spot !== null) this.set.revealSpot(asked.key, asked.spot);
  }
}
