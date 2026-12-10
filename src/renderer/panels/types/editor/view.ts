import { tabTooltipOf } from '../../../../shared/editor/refs';
import type { EditorUi } from '../../../../shared/types';
import { closed, movedAcross, NO_TABS, type EditorGroup, type EditorTab } from './editor-tabs';
import { changeEditorTabs, detachedFileOf, editorSetKey, editorStore, editorTabsOnShow } from './state';
import { store } from '../../../state/app';
import { app } from './app';
import { element } from '../../../ui/dom';
import type { MenuItem } from '../../../ui/menu';
import { closeIcon } from '../../../ui/svg';
import { setTooltip } from '../../../ui/tooltip';
import { EditorSetView, type ShownSet } from './set-view';
import { changeGroup } from './group';
import { moveToWindow, windowMoves, type SendToWindow } from './window-moves';
import { toEditorWindow } from './editor-windows';

/** A file sent out of the main window's Editor goes straight to the Editor's windows. */
const sendHere: SendToWindow = (open) => void toEditorWindow(open);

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
  const under = await app().windows.at(at);
  if (typeof under === 'number' && editorSetKey() === owner) moveToWindow(sendHere, detachedFileOf(tab.ref), under, () => changeGroup(SET_ON_SHOW, tab.key, (each) => closed(each, tab.key)));
}

/**
 * Move to the other side unless the tab is alone in an Editor that is not split (a side's only tab moved ends the split), then the moves to an Editor window of its own (`windowMoves`), which take the tab out of the Editor, as a move to the other side does.
 */
function moves(tab: EditorTab, group: EditorGroup, split: boolean): MenuItem[] {
  return [
    ...(split || group.tabs.length > 1 ? [{ label: 'Move to the other side', onSelect: () => changeEditorTabs((set) => movedAcross(set, tab.key)) }] : []),
    ...windowMoves(sendHere, detachedFileOf(tab.ref), editorStore.get().windows, () => changeGroup(SET_ON_SHOW, tab.key, (each) => closed(each, tab.key))),
  ];
}

/**
 * THE EDITOR'S VIEW, one for the window: the files open for the tab on show, drawn as a set (set-view.ts), with the Editor's own buttons at the end of the last group's head.
 * Built apart from the layout, and shown in the drawer over the terminal area (controller.ts places it).
 * What is open lives in the store, one set per session, so a switch of session tabs draws it again from there.
 * How a diff is drawn (the view, whitespace, Changes only) is the window's `editorUi`, kept for the next launch.
 */
export class EditorView {
  private readonly set = new EditorSetView(SET_ON_SHOW, () => this.controls());
  readonly el = this.set.el;
  /** Closes every file of the tab on show at once, where Esc and a press on claude only close the drawer and keep them. */
  private readonly closeButton = element('button', 'icon-btn compact editor-close');

  /**
   * `fullScreen` is the drawer's Full screen button, placed before Close all files.
   * `putInSight` brings the Editor into view, for a file just opened in it.
   */
  constructor(
    private readonly fullScreen: HTMLButtonElement,
    private readonly putInSight: () => void,
  ) {
    this.closeButton.type = 'button';
    this.closeButton.innerHTML = closeIcon(14);
    this.closeButton.setAttribute('aria-label', CLOSE_ALL);
    setTooltip(this.closeButton, CLOSE_ALL);
    this.closeButton.addEventListener('click', () => changeEditorTabs(() => NO_TABS));
    // Esc closes the drawer it is in, as it closes the history.
    this.el.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
      event.preventDefault();
      editorStore.set({ drawer: false });
    });
    const redraw = (): void => {
      this.set.draw();
      this.reveal();
    };
    editorStore.watch(['tabs', 'asked'], redraw);
    app().sessions.watch(['onShow'], redraw);
    store.watch(['editorUi'], (view, before) => this.set.redrawDocs(view.editorUi.ignoreWs !== before.editorUi.ignoreWs));
    this.set.draw();
  }

  /** The Editor's own buttons, in their order in the last group's head; Close all files stays the last. */
  private controls(): HTMLElement[] {
    return [this.fullScreen, this.closeButton];
  }

  /** Give the keys to the file on show, so `j` and `k` step through it at once. */
  focus(): void {
    this.set.focus();
  }

  /** The view may have come into sight: each file on show brings a spot asked for meanwhile into sight. */
  shown(): void {
    this.set.shown();
  }

  /** Put a file just opened in sight, hand a spot asked to be brought into sight to the tab on show when it is the tab it was asked for, and clear the ask, so it is taken once. */
  private reveal(): void {
    const { asked } = editorStore.get();
    if (!asked) return;
    editorStore.set({ asked: null });
    this.putInSight();
    if (asked.spot !== null) this.set.revealSpot(asked.key, asked.spot);
  }
}
