import { allTabs, closed, NO_TABS, openedIn, shownTab, type EditorTab, type EditorTabs } from './editor-tabs';
import { EditorSetView, type ShownSet } from './set-view';
import { changeGroup } from './group';
import { moveToWindow, windowMoves, type SendToWindow } from './window-moves';
import type { ToMain, ToWindow } from './window-messages';
import './detached.css';
import { look } from './look';
import type { AppApi, MenuItem } from '@ortho-code/claude-ui-plugin-kit/app';
import type { EditorUi } from '../picks';
import { keyOf, tabNameOf, tabTooltipOf, type FileRef } from '../refs';
import type { DetachedFile, EditorWindowOpen, EditorWindowSummary } from './between-windows';
import { rememberTranscript, transcriptOf } from './reads';

/** Its button's label and tooltip. */
const BACK = 'Back to the main window';

/** What the window shows when it was opened with no file. */
function noFileNote(): HTMLElement {
  const note = look().element('p', 'editor-detached-note');
  note.textContent = 'This window has no file to show.';
  return note;
}

/**
 * AN EDITOR WINDOW OF ITS OWN: files moved or sent out of the main window's Editor, in tabs, drawn as the Editor draws a set (set-view.ts), with Back to the main window at the end of its head.
 * It follows no session tab, and holds files of any session; its picks (the view, whitespace, Changes only) start as the Editor's were when it was made and are its own from then on, kept for as long as it is open.
 * It tells the Editor in the main window the files it holds after every change, so a file opened that it holds is shown here, and it closes once its last tab goes.
 */
class DetachedEditor {
  private readonly back = look().element('button', 'icon-btn compact editor-back');
  private set: EditorTabs = NO_TABS;
  private picks: EditorUi;
  /** Every other Editor window, as the main window's Editor last told of them, for the tab menu's moves. */
  private others: readonly EditorWindowSummary[] = [];
  /** The name of the session each file belongs to, by its tab's key, as the window that sent it said; the window holds no sessions of its own to name them from. */
  private readonly sessions = new Map<string, string | null>();
  private readonly view: EditorSetView;
  readonly el: HTMLElement;

  /** A file moved on from here goes through the main window's Editor. */
  private readonly sendOn: SendToWindow;

  constructor(
    file: DetachedFile,
    private readonly app: AppApi,
  ) {
    this.sendOn = (open) => this.tellMain({ kind: 'to-window', open });
    this.picks = file.picks;
    this.back.type = 'button';
    this.back.innerHTML = look().icons.return;
    this.back.setAttribute('aria-label', BACK);
    look().setTooltip(this.back, BACK);
    this.back.addEventListener('click', () => {
      const shown = shownTab(this.set);
      if (shown) this.goBack(shown);
    });
    this.view = new EditorSetView(this.source(), () => [this.back]);
    this.el = this.view.el;
    this.el.classList.add('editor-detached');
    this.sessions.set(keyOf(file.ref), file.session);
    if (file.ref.kind === 'session') rememberTranscript(file.ref.session, file.transcript);
    this.change((set) => openedIn(set, file.ref, true));
    // Heard once the file it was made for is open, so a file sent while the window loaded follows it.
    app.windows.on((message, from) => {
      if (from === 'main') this.heard(message as ToWindow);
    });
    this.view.focus();
  }

  private heard(message: ToWindow): void {
    if (message.kind === 'windows') {
      this.others = message.windows;
      return;
    }
    const { file: sent, keep, spot } = message;
    this.sessions.set(keyOf(sent.ref), sent.session);
    if (sent.ref.kind === 'session') rememberTranscript(sent.ref.session, sent.transcript);
    this.change((set) => openedIn(set, sent.ref, keep));
    if (spot) this.view.revealSpot(keyOf(sent.ref), spot);
  }

  private tellMain(message: ToMain): void {
    this.app.windows.send('main', message);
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
    return { ref: tab.ref, picks: this.picks, session: this.sessions.get(tab.key) ?? null, transcript: tab.ref.kind === 'session' ? transcriptOf(tab.ref.session) : '' };
  }

  /** Change the set by one of the rules, draw it, and tell main what it holds now; with no file left, the window closes. */
  private change(change: (set: EditorTabs) => EditorTabs): void {
    const next = change(this.set);
    if (next === this.set) return;
    this.set = next;
    const refs: FileRef[] = allTabs(next).map((tab) => tab.ref);
    const shown = shownTab(next)?.ref ?? null;
    this.tellMain({ kind: 'tabs', refs, shown });
    if (shown) this.app.windows.setTitle(tabNameOf(shown));
    if (refs.length === 0) {
      window.close();
      return;
    }
    this.view.draw();
  }

  /** The moves to another Editor window, then Back to the main window; each takes the tab out of this one. */
  private moves(tab: EditorTab): MenuItem[] {
    return [...windowMoves(this.sendOn, this.fileOf(tab), this.others, () => this.drop(tab)), { label: BACK, onSelect: () => this.goBack(tab) }];
  }

  /** A tab let go of at `at` over another Editor window moves there, and over the main window goes back to it, as the menu's moves do; anywhere else it stays. */
  private async dropOnWindow(tab: EditorTab, at: { x: number; y: number }): Promise<void> {
    const under = await this.app.windows.at(at);
    if (under === 'main') this.goBack(tab);
    else if (under !== null) moveToWindow(this.sendOn, this.fileOf(tab), under, () => this.drop(tab));
  }

  private goBack(tab: EditorTab): void {
    this.tellMain({ kind: 'back', ref: tab.ref });
    this.drop(tab);
  }

  private drop(tab: EditorTab): void {
    changeGroup(this.source(), tab.key, (group) => closed(group, tab.key));
  }
}

/** Start the Editor in a window of its own: the file it was opened with, in tabs, put first in the page, ahead of what the app placed there as it loaded, such as the toast's bar. */
export function startEditorWindow(app: AppApi): void {
  const request = app.windows.data() as EditorWindowOpen | null;
  document.body.prepend(request ? new DetachedEditor(request.file, app).el : noFileNote());
}
