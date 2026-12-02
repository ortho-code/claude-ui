import type { ArtifactFrame } from '../../../../../shared/editor/artifacts';
import type { ArtifactRef, FileRef } from '../../../../../shared/editor/refs';
import type { Spot } from '../../../../rules/spots';
import { element } from '../../../../ui/dom';
import { outsideIcon } from '../../../../ui/svg';
import { setTooltip } from '../../../../ui/tooltip';
import { actionButton } from '../../../headers';
import { viewButton } from '../../../view-switch';
import type { Doc, DocHost, DocView } from '../file/doc';
import { SessionDoc } from '../file/session-doc';
import './doc.css';

/** What the tab shows: the artifact's page, or the file it was published from. */
type Shown = 'page' | 'source';

const SHOWN = [
  { id: 'page', label: 'The page', icon: 'eye' },
  { id: 'source', label: 'Its source file', icon: 'file' },
] as const;

/** What stands in the page's place while its frame is asked for, and where there is none. */
const ASKING = 'Reading the artifact…';
const GONE = 'The file it was published from is no longer on disk.';
const NOT_RECORDED = "This session's transcript does not record publishing it.";
/** The line over a page whose source changed after the publish. */
const CHANGED = 'Changed since it was published, so this may differ from the page on claude.ai.';

/** The frame's sandbox: its scripts run, in an origin of their own, with no way to the app, to the window around it, or to open anything. */
const SANDBOX = 'allow-scripts';

/**
 * AN ARTIFACT'S TAB in the Editor: the page a session published, drawn in a sandboxed frame from the file it was published from, which main serves (src/main/files/artifact-frames.ts), so it shows that file as it is now; or that file itself, as any file the session changed is shown (`SessionDoc`).
 * The page is asked for again on Reload and each time the tab comes into sight; nothing watches the file.
 */
export class ArtifactDoc implements Doc {
  readonly kind = 'artifact';
  readonly view: DocView;
  private readonly el = element('div', 'artifact-doc');
  private readonly bar = element('div', 'artifact-bar');
  private readonly switcher = element('div', 'panel-views');
  private readonly line = element('span', 'artifact-line');
  private readonly page = element('div', 'artifact-page');
  private shown: Shown = 'page';
  /** The source's file view, made the first time it is shown. */
  private source: SessionDoc | null = null;
  /** The latest ask for the frame, so an earlier one that answers last draws nothing. */
  private asks = 0;
  private released = false;

  constructor(
    private ref: ArtifactRef,
    private readonly host: DocHost,
  ) {
    const reload = actionButton('Reload');
    reload.addEventListener('click', () => this.refresh(true));
    const outside = element('button', 'icon-btn compact artifact-outside');
    outside.type = 'button';
    outside.innerHTML = outsideIcon(14);
    outside.setAttribute('aria-label', 'Open in browser');
    setTooltip(outside, 'Open in browser');
    outside.addEventListener('click', () => window.claudeUi.openExternal(this.ref.url));
    this.bar.append(this.switcher, this.line, reload, outside);
    this.el.append(this.bar, this.page);
    this.view = {
      el: this.el,
      focus: () => (this.shown === 'source' ? this.source?.view.focus() : this.page.querySelector('iframe')?.focus()),
      shown: () => this.refresh(),
      redraw: () => this.source?.view.redraw(),
      reload: () => this.source?.view.reload(),
      revealSpot: (spot: Spot) => this.source?.view.revealSpot(spot),
    };
    this.show('page');
  }

  showRef(ref: FileRef): Promise<void> {
    if (ref.kind !== 'artifact' || (ref.url === this.ref.url && ref.session === this.ref.session && ref.source === this.ref.source && ref.seq === this.ref.seq)) return Promise.resolve();
    this.ref = ref;
    this.source?.release();
    this.source = null;
    this.show(this.shown);
    return Promise.resolve();
  }

  release(): void {
    this.released = true;
    this.source?.release();
  }

  private show(shown: Shown): void {
    this.shown = shown;
    this.switcher.replaceChildren(...SHOWN.map((each) => viewButton(each, each.id === shown, () => this.show(each.id))));
    if (shown === 'source') {
      this.source ??= new SessionDoc({ kind: 'session', session: this.ref.session, path: this.ref.source }, this.host);
      this.line.textContent = '';
      this.page.replaceChildren(this.source.view.el);
      return;
    }
    this.refresh();
  }

  /**
   * Ask main for the page again and draw it, while the page is on show: a page whose file is unchanged keeps its frame, and with it whatever was done on the page, unless `again`, as on Reload.
   * A frame taken out of the page, as when another tab or session is shown or the Editor moves between drawer and dock, loads afresh when it is put back, whatever this keeps.
   */
  private refresh(again = false): void {
    if (this.shown !== 'page' || this.released) return;
    const ask = ++this.asks;
    if (!this.page.querySelector('iframe')) this.say(ASKING);
    void window.claudeUi.artifactFrame(this.ref.session, this.ref.url).then((frame) => {
      if (ask === this.asks && this.shown === 'page' && !this.released) this.draw(frame, again);
    });
  }

  private draw(frame: ArtifactFrame, again: boolean): void {
    this.line.textContent = frame.changed ? CHANGED : '';
    if (frame.src === null) {
      this.say(frame.published ? GONE : NOT_RECORDED, true);
      return;
    }
    if (!again && this.page.querySelector('iframe')?.getAttribute('src') === frame.src) return;
    const iframe = element('iframe', 'artifact-frame');
    iframe.setAttribute('sandbox', SANDBOX);
    iframe.title = this.ref.title;
    iframe.src = frame.src;
    this.page.replaceChildren(iframe);
  }

  /** Put a sentence in the page's place, with a button to open the page in the browser where `outside`. */
  private say(text: string, outside = false): void {
    const note = element('div', 'pane-placeholder artifact-note');
    const words = element('p');
    words.textContent = text;
    note.append(words);
    if (outside) {
      const open = element('button', 'primary');
      open.type = 'button';
      open.textContent = 'Open in browser';
      open.addEventListener('click', () => window.claudeUi.openExternal(this.ref.url));
      const row = element('div', 'pane-actions');
      row.append(open);
      note.append(row);
    }
    this.page.replaceChildren(note);
  }
}
