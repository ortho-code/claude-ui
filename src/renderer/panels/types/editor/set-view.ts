import { keyOf, type FileRef } from '../../../../shared/editor/refs';
import type { EditorUi } from '../../../../shared/types';
import { allTabs, EVEN_SHARE, focusedOn, groupOf, inGroupOf, NO_GROUP, sharedAs, shownTab, steppedIn, updated, type EditorTabs } from '../../../rules/editor-tabs';
import type { Spot } from '../../../rules/spots';
import { element } from '../../../ui/dom';
import { placeChildren } from '../../../ui/keyed';
import { redrawAll, WIDE_PX, type Doc, type DocHost } from './file/doc';
import { docFor } from './file/kinds';
import { groupDivider, shareWidth } from './divider';
import { EditorGroupView, type TabSet } from './group';
import './view.css';

/** A set of tabs as a view draws it: whose set it is and the set itself, changed by the rules, and how its files draw a diff. */
export interface ShownSet extends TabSet {
  /** The set to draw now, `key` saying whose it is, so a set of another owner that happens to be equal is drawn afresh. */
  current(): { key: string; set: EditorTabs };
  picks(): EditorUi;
  pick(change: Partial<EditorUi>): void;
}

/**
 * A SET OF THE EDITOR'S TABS, DRAWN: by group (group.ts), each with its tabs in a head of its own and the one on show below them; two groups stand side by side with a divider between them, and the buttons `controls` gives sit at the end of the last group's head.
 * A press anywhere in a group, or the keys reaching it, makes it the one last pressed, whose file is the one on show.
 * Each open file is a `Doc`, kept while its tab stays in the set drawn; the set itself is its source's, drawn again on `draw()`.
 */
export class EditorSetView {
  readonly el = element('div', 'editor-view');
  /** A view per group drawn, the first always there. */
  private readonly groups: EditorGroupView[] = [];
  private readonly divider = groupDivider(
    () => {
      const [first, second] = this.groups;
      return first && second ? [first.el, second.el] : null;
    },
    (share) => this.source.change((set) => sharedAs(set, share ?? EVEN_SHARE)),
  );
  private readonly resized = new ResizeObserver(() => this.measure());
  private readonly docs = new Map<string, Doc>();
  /** What each file's tab was last told about its group's width, so one drawn for the other side of `WIDE_PX` is drawn again. */
  private readonly drawnWide = new Map<string, boolean>();
  /** The set last drawn, so a change that leaves it alone draws nothing. */
  private drawn: { key: string; set: EditorTabs } | null = null;

  constructor(
    private readonly source: ShownSet,
    private readonly controls: () => HTMLElement[],
  ) {}

  /** Hold the buttons `controls` gives at the end of the last group's head again, as after one of them changed. */
  holdControls(): void {
    this.groups.at(-1)?.holdControls(this.controls());
  }

  /** Draw every file again, as after a pick changed how they draw; read again with `ignoreWsChanged`, since hiding whitespace asks git for another diff. */
  redrawDocs(ignoreWsChanged: boolean): void {
    redrawAll(this.docs.values(), ignoreWsChanged);
  }

  /** Give the keys to the file on show, so `j` and `k` step through it at once. */
  focus(): void {
    const shown = shownTab(this.source.current().set);
    if (shown) this.docs.get(shown.key)?.view.focus();
  }

  /** Bring `spot` into sight in the tab `key`, while it is the tab on show. */
  revealSpot(key: string, spot: Spot): void {
    if (shownTab(this.source.current().set)?.key === key) this.docs.get(key)?.view.revealSpot(spot);
  }

  /** The view may have come into sight: each file on show brings a spot asked for meanwhile into sight. */
  shown(): void {
    for (const group of this.source.current().set.groups) if (group.active !== null) this.docs.get(group.active)?.view.shown();
  }

  /** Measure each group against `WIDE_PX`; under Fit, a file drawn for the other side of it, by its group's width changing or by moving to the other group, is drawn again. */
  private measure(): void {
    const { set } = this.source.current();
    const fit = this.source.picks().view === 'fit';
    this.groups.forEach((group, index) => {
      group.wide = group.el.clientWidth >= WIDE_PX;
      if (!fit) return;
      for (const tab of set.groups[index]?.tabs ?? []) {
        const drawn = this.drawnWide.get(tab.key);
        if (drawn !== undefined && drawn !== group.wide) this.docs.get(tab.key)?.view.redraw();
      }
    });
  }

  /** Draw the source's set: each group's tabs and its file on show, side by side, the docs of tabs that left it let go. */
  draw(): void {
    const current = this.source.current();
    const { set } = current;
    if (this.drawn?.key === current.key && this.drawn.set === set) return;
    this.drawn = current;
    for (const [docKey, doc] of this.docs) {
      if (allTabs(set).some((tab) => tab.key === docKey)) continue;
      doc.release();
      this.docs.delete(docKey);
      this.drawnWide.delete(docKey);
    }
    const groups = set.groups.length > 0 ? set.groups : [NO_GROUP];
    this.placeGroups(groups.length);
    const split = groups.length > 1;
    this.el.classList.toggle('split', split);
    groups.forEach((group, index) => {
      const view = this.groups[index]!;
      view.el.classList.toggle('focused', split && index === set.focused);
      const active = group.tabs.find((tab) => tab.key === group.active);
      view.draw(group, active ? this.docOf(active.key, active.ref).view.el : null, split);
    });
    shareWidth(this.groups[0]!.el, this.groups[1]?.el ?? null, split ? set.share : null);
    this.measure();
    this.shown();
  }

  /** Keep `count` group views, the divider between two, and the buttons `controls` gives in the last one's head. */
  private placeGroups(count: number): void {
    while (this.groups.length < count) {
      const group = new EditorGroupView(this.source);
      const index = this.groups.length;
      // Any press in a group, on a tab or in its file, makes it the one last pressed, and so do the keys reaching it, as Tab moves them.
      const pressed = (): void => this.source.change((set) => focusedOn(set, index));
      group.el.addEventListener('pointerdown', pressed, { capture: true });
      group.el.addEventListener('focusin', pressed);
      this.resized.observe(group.el);
      this.groups.push(group);
    }
    for (const gone of this.groups.splice(count)) {
      this.resized.unobserve(gone.el);
      gone.release();
      gone.el.remove();
    }
    const els = this.groups.map((group) => group.el);
    placeChildren(this.el, count > 1 ? [els[0]!, this.divider, ...els.slice(1)] : els);
    this.holdControls();
  }

  /** The doc of the tab `key`, made for `ref`'s kind: the one it has, showing `ref`, unless the same file is opened again as the other kind, as after git started or stopped ignoring it, or after its checkout could not be read. */
  private docOf(key: string, ref: FileRef): Doc {
    const found = this.docs.get(key);
    if (found?.kind === ref.kind) {
      void found.showRef(ref);
      return found;
    }
    found?.release();
    const host = this.docHost((): Doc => doc);
    const doc = docFor(ref, host);
    this.docs.set(key, doc);
    return doc;
  }

  /** What a tab asks of the set it is in; `doc` is the tab asking, once it is made. */
  private docHost(doc: () => Doc): DocHost {
    return {
      picks: () => this.source.picks(),
      wide: () => {
        const key = this.keyOfDoc(doc());
        if (key === undefined) return false;
        const wide = this.groups[groupOf(this.source.current().set, key)]?.wide ?? false;
        this.drawnWide.set(key, wide);
        return wide;
      },
      pick: (change) => this.source.pick(change),
      step: (next) => {
        const now = this.keyOfDoc(doc());
        if (now === undefined) return;
        this.docs.delete(now);
        this.drawnWide.delete(now);
        // A file with a tab of its own already is put on show in that tab, and this one goes (`stepped`); else this doc moves to the new file's key, so the draw that follows finds it there, showing that file already.
        if (this.docs.has(keyOf(next))) doc().release();
        else this.docs.set(keyOf(next), doc());
        this.source.change((set) => steppedIn(set, now, next));
      },
      refreshed: (next) => {
        const now = this.keyOfDoc(doc());
        if (now !== undefined) this.source.change((set) => inGroupOf(set, now, (group) => updated(group, now, next)));
      },
    };
  }

  private keyOfDoc(doc: Doc): string | undefined {
    return [...this.docs].find(([, each]) => each === doc)?.[0];
  }
}
