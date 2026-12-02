import { pathOf, tabNameOf, tabTooltipOf, type FileRef } from '../../../../shared/editor/refs';
import type { DetachedFile, EditorUi } from '../../../../shared/types';
import { element } from '../../../ui/dom';
import type { MenuItem } from '../../../ui/menu';
import { RETURN_ICON } from '../../../ui/svg';
import { copyPathItems } from '../../../ui/copy-path';
import { setTooltip } from '../../../ui/tooltip';
import type { PanelTabs } from '../../contract';
import { tabsHeader } from '../../headers';
import { HeaderTabs } from '../../tabs';
import { redrawAll, WIDE_PX, type Doc, type DocHost } from './file/doc';
import { docFor } from './file/kinds';
import './view.css';
import './group.css';
import './detached.css';

/** Its button's label and tooltip. */
const BACK = 'Back to the main window';

/** What the window shows when main names no file for it, which only a page opened outside a file's own window gets. */
export function noFileNote(): HTMLElement {
  const note = element('p', 'editor-detached-note');
  note.textContent = 'This window has no file to show.';
  return note;
}

/**
 * A FILE IN A WINDOW OF ITS OWN: one file of the Editor, moved out of it, drawn by the same file view as an Editor tab, under a head with its name and Back to the main window.
 * It follows no session tab, and its picks (the view, whitespace, Changes only) start as the Editor's were and are its own from then on, kept for as long as the window is open.
 * A step to another file shows that file here, and tells main, which names the window after it.
 */
export class DetachedFileView {
  readonly el = element('div', 'editor-view editor-detached');
  private readonly group = element('div', 'editor-group');
  private readonly tabs = new HeaderTabs();
  private readonly body = element('div', 'editor-body');
  private readonly back = element('button', 'icon-btn compact editor-back');
  private ref: FileRef;
  private picks: EditorUi;
  private readonly doc: Doc;
  /** Whether the file was last drawn wide enough for Fit to draw it split. */
  private wide = false;

  constructor(file: DetachedFile) {
    this.ref = file.ref;
    this.picks = file.picks;
    this.back.type = 'button';
    this.back.innerHTML = RETURN_ICON;
    this.back.setAttribute('aria-label', BACK);
    setTooltip(this.back, BACK);
    this.back.addEventListener('click', () => this.goBack());
    this.group.append(tabsHeader(this.tabs, [this.back]), this.body);
    this.el.append(this.group);
    this.doc = docFor(this.ref, this.host());
    this.body.append(this.doc.view.el);
    new ResizeObserver(() => this.measure()).observe(this.body);
    this.drawHead();
    this.doc.view.focus();
  }

  private host(): DocHost {
    return {
      picks: () => this.picks,
      wide: () => (this.wide = this.body.clientWidth >= WIDE_PX),
      pick: (change) => {
        const before = this.picks;
        this.picks = { ...before, ...change };
        redrawAll([this.doc], this.picks.ignoreWs !== before.ignoreWs);
      },
      step: (ref) => {
        this.ref = ref;
        this.drawHead();
        window.claudeUi.showDetached(ref);
      },
      refreshed: (ref) => {
        this.ref = ref;
      },
    };
  }

  /** Under Fit, a file drawn for the other side of `WIDE_PX` than it is now is drawn again. */
  private measure(): void {
    if (this.picks.view === 'fit' && this.body.clientWidth >= WIDE_PX !== this.wide) this.doc.view.redraw();
  }

  private goBack(): void {
    window.claudeUi.returnEditorFile(this.ref);
  }

  private drawHead(): void {
    const path = pathOf(this.ref);
    const tabs: PanelTabs = {
      tabs: [{ id: path, text: tabNameOf(this.ref), tooltip: tabTooltipOf(this.ref), shown: true, cold: false, preview: false, button: { mark: 'close', tooltip: 'Close' }, cluster: null }],
      add: null,
      kebabLabel: 'File options',
      select: () => {},
      press: () => window.close(),
      menu: () => this.menu(path),
      rename: () => {},
      reorder: () => {},
      showCluster: () => {},
      folded: false,
      fold: () => {},
    };
    this.tabs.draw(tabs);
  }

  /** The tab's menu: Copy path (and Copy Windows path under WSL), Back to the main window, Close, which closes the window. */
  private menu(path: string): MenuItem[] {
    return [
      ...copyPathItems(path),
      { label: BACK, onSelect: () => this.goBack() },
      { label: 'Close', onSelect: () => window.close() },
    ];
  }
}
