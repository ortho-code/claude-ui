import { keyOf, tabTooltipOf, type FileRef } from '../../../../shared/editor/refs';
import type { DetachedFile, EditorUi, EditorWindowSummary } from '../../../../shared/types';
import { allTabs, closed, NO_TABS, openedIn, shownTab, type EditorTab, type EditorTabs } from '../../../rules/editor-tabs';
import { element } from '../../../ui/dom';
import type { MenuItem } from '../../../ui/menu';
import { RETURN_ICON } from '../../../ui/svg';
import { setTooltip } from '../../../ui/tooltip';
import { EditorSetView, type ShownSet } from './set-view';
import { changeGroup } from './group';
import { moveToWindow, windowMoves } from './window-moves';
import './detached.css';

/** Its button's label and tooltip. */
const BACK = 'Back to the main window';

/** What the window shows when main names no file for it, which only a page opened outside an Editor window gets. */
export function noFileNote(): HTMLElement {
  const note = element('p', 'editor-detached-note');
  note.textContent = 'This window has no file to show.';
  return note;
}

/**
 * AN EDITOR WINDOW OF ITS OWN: files moved or sent out of the main window's Editor, in tabs, drawn as the Editor draws a set (set-view.ts), with Back to the main window at the end of its head.
 * It follows no session tab, and holds files of any session; its picks (the view, whitespace, Changes only) start as the Editor's were when it was made and are its own from then on, kept for as long as it is open.
 * It tells main the files it holds after every change, so a file opened that it holds is shown here, and it closes once its last tab goes.
 */
export class DetachedEditor {
  private readonly back = element('button', 'icon-btn compact editor-back');
  private set: EditorTabs = NO_TABS;
  private picks: EditorUi;
  /** Every other Editor window, as main last told of them, for the tab menu's moves. */
  private others: readonly EditorWindowSummary[] = [];
  /** The name of the session each file belongs to, by its tab's key, as the window that sent it said; the window holds no sessions of its own to name them from. */
  private readonly sessions = new Map<string, string | null>();
  private readonly view: EditorSetView;
  readonly el: HTMLElement;

  constructor(file: DetachedFile) {
    this.picks = file.picks;
    this.back.type = 'button';
    this.back.innerHTML = RETURN_ICON;
    this.back.setAttribute('aria-label', BACK);
    setTooltip(this.back, BACK);
    this.back.addEventListener('click', () => {
      const shown = shownTab(this.set);
      if (shown) this.goBack(shown);
    });
    this.view = new EditorSetView(this.source(), () => [this.back]);
    this.el = this.view.el;
    this.el.classList.add('editor-detached');
    window.claudeUi.onEditorWindows((windows) => (this.others = windows));
    window.claudeUi.onEditorWindowOpen((sent, keep, spot) => {
      this.sessions.set(keyOf(sent.ref), sent.session);
      this.change((set) => openedIn(set, sent.ref, keep));
      if (spot) this.view.revealSpot(keyOf(sent.ref), spot);
    });
    this.sessions.set(keyOf(file.ref), file.session);
    this.change((set) => openedIn(set, file.ref, true));
    this.view.focus();
  }

  private source(): ShownSet {
    return {
      current: () => ({ key: '', set: this.set }),
      change: (change) => this.change(change),
      picks: () => this.picks,
      pick: (change) => {
        const before = this.picks;
        this.picks = { ...before, ...change };
        this.view.redrawDocs(this.picks.ignoreWs !== before.ignoreWs);
      },
      moves: (tab) => this.moves(tab),
      droppedOutside: (tab, at) => void this.dropOnWindow(tab, at),
      tooltipOf: (tab) => {
        const session = this.sessions.get(tab.key);
        return `${tabTooltipOf(tab.ref)}${session ? `\nSession: ${session}` : ''}`;
      },
    };
  }

  /** The tab's file as another window gets it: drawn as this window draws a diff now, with the session it belongs to as this window was told. */
  private fileOf(tab: EditorTab): DetachedFile {
    return { ref: tab.ref, picks: this.picks, session: this.sessions.get(tab.key) ?? null };
  }

  /** Change the set by one of the rules, draw it, and tell main what it holds now; with no file left, the window closes. */
  private change(change: (set: EditorTabs) => EditorTabs): void {
    const next = change(this.set);
    if (next === this.set) return;
    this.set = next;
    const refs: FileRef[] = allTabs(next).map((tab) => tab.ref);
    window.claudeUi.detachedTabs(refs, shownTab(next)?.ref ?? null);
    if (refs.length === 0) {
      window.close();
      return;
    }
    this.view.draw();
  }

  /** The moves to another Editor window, then Back to the main window; each takes the tab out of this one. */
  private moves(tab: EditorTab): MenuItem[] {
    return [...windowMoves(this.fileOf(tab), this.others, () => this.drop(tab)), { label: BACK, onSelect: () => this.goBack(tab) }];
  }

  /** A tab let go of at `at` over another Editor window moves there, and over the main window goes back to it, as the menu's moves do; anywhere else it stays. */
  private async dropOnWindow(tab: EditorTab, at: { x: number; y: number }): Promise<void> {
    const under = await window.claudeUi.windowAt(at.x, at.y);
    if (under === 'main') this.goBack(tab);
    else if (under !== null) moveToWindow(this.fileOf(tab), under, () => this.drop(tab));
  }

  private goBack(tab: EditorTab): void {
    window.claudeUi.returnEditorFile(tab.ref);
    this.drop(tab);
  }

  private drop(tab: EditorTab): void {
    changeGroup(this.source(), tab.key, (group) => closed(group, tab.key));
  }
}
