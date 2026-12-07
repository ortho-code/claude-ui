import { pathOf, tabNameOf } from '../../../../shared/editor/refs';
import { closed, closedOthers, inGroupOf, kept, movedAcross, NO_GROUP, picked, reordered, type EditorGroup, type EditorTab, type EditorTabs } from '../../../rules/editor-tabs';
import { element } from '../../../ui/dom';
import { placeChildren } from '../../../ui/keyed';
import type { MenuItem } from '../../../ui/menu';
import { copyPathItems } from '../../../ui/copy-path';
import type { PanelTab, PanelTabs } from '../../contract';
import { tabsHeader } from '../../headers';
import { HeaderTabs } from '../../tabs';
import './group.css';

/** The drag group every Editor group's tabs share, so a tab dragged from one row drops into the other. */
const DRAG_GROUP = 'editor-groups';

/** The set of tabs a group belongs to, which a press on a tab or in its menu changes. */
export interface TabSet {
  /** Change the set by one of the rules of `rules/editor-tabs.ts`. */
  change(change: (set: EditorTabs) => EditorTabs): void;
  /** Where a tab's menu offers to move its file: to another group or another window; `split` says whether another group stands beside `group`. */
  moves(tab: EditorTab, group: EditorGroup, split: boolean): MenuItem[];
  /** What a tab's tooltip names, before the line a preview adds. */
  tooltipOf(tab: EditorTab): string;
  /** A drag of `tab` was let go of outside its window, at the screen point `at`, as over another window. */
  droppedOutside(tab: EditorTab, at: { x: number; y: number }): void;
}

/**
 * One group of the Editor's tabs, drawn: its tabs in a head of its own, drawn with the tabs a panel's header draws (`HeaderTabs`), and the file on show below them.
 * A press on a tab or in its menu changes the group holding that tab in its set, and a tab dragged into the other group's row moves there; the files themselves are the Editor's view's (view.ts), handed in to be shown.
 */
export class EditorGroupView {
  readonly el = element('div', 'editor-group');
  private readonly tabs = new HeaderTabs(DRAG_GROUP);
  /** Where the Editor's own buttons sit while this group's head holds them. */
  private readonly controls = element('span', 'editor-controls');
  private readonly body = element('div', 'editor-body');
  /** Whether it is wide enough for Fit to draw a diff split, as the Editor's view last measured it. */
  wide = false;

  constructor(private readonly set: TabSet) {
    this.el.append(tabsHeader(this.tabs, [this.controls]), this.body);
  }

  /** Let go of its tab strip's place in the drag group and its Sortables, as it leaves the window. */
  release(): void {
    this.tabs.release();
  }

  /** Hold the Editor's own buttons at the end of this group's head, leaving in place those it holds already, so a press on one survives the draw its own press starts. */
  holdControls(buttons: readonly HTMLElement[]): void {
    placeChildren(this.controls, buttons);
  }

  /** Draw `group`'s tabs, and below them `shown`, the view of its file on show, or nothing for null; `split` says whether another group stands beside it. */
  draw(group: EditorGroup, shown: HTMLElement | null, split: boolean): void {
    this.tabs.draw(tabsOf(this.set, group, split));
    if (!shown) this.body.replaceChildren();
    else if (this.body.firstChild !== shown) this.body.replaceChildren(shown);
  }
}

/** Change the group of `set` holding the tab `key` by one of the rules. */
export function changeGroup(set: TabSet, key: string, change: (group: EditorGroup) => EditorGroup): void {
  set.change((each) => inGroupOf(each, key, change));
}

function tabsOf(set: TabSet, group: EditorGroup, split: boolean): PanelTabs {
  return {
    tabs: group.tabs.map(
      (tab): PanelTab => ({
        id: tab.key,
        text: tabNameOf(tab.ref),
        tooltip: `${set.tooltipOf(tab)}${tab.preview ? '\nA preview: the next file opened takes its place. Pin it, or double-click it, to keep it.' : ''}`,
        shown: tab.key === group.active,
        cold: false,
        preview: tab.preview,
        button: { mark: 'close', tooltip: 'Close' },
        cluster: null,
      }),
    ),
    add: null,
    kebabLabel: 'File options',
    select: (id) => changeGroup(set, id, (each) => picked(each, id)),
    press: (id) => changeGroup(set, id, (each) => closed(each, id)),
    menu: (id) => menu(set, group, id, split),
    // A double-click on a tab's name keeps it, as on a preview in an editor.
    rename: (id) => changeGroup(set, id, (each) => kept(each, id)),
    reorder: (ids) => changeGroup(set, ids[0] ?? '', (each) => reordered(each, ids)),
    moveAcross: (id, at) => set.change((each) => movedAcross(each, id, at)),
    dropOutside: (id, at) => {
      const tab = group.tabs.find((each) => each.key === id);
      if (tab) set.droppedOutside(tab, at);
    },
    showCluster: () => {},
    folded: false,
    fold: () => {},
  };
}

/**
 * A tab's menu: Pin while it is a preview, Copy path (and Copy Windows path under WSL), the moves its set offers, Close other tabs while its group has others, Close, and Close all, which closes its group, while there are others.
 * `split` says whether another group stands beside its group.
 */
function menu(set: TabSet, group: EditorGroup, id: string, split: boolean): MenuItem[] | null {
  const tab = group.tabs.find((each) => each.key === id);
  if (!tab) return null;
  const path = pathOf(tab.ref);
  return [
    ...(tab.preview ? [{ label: 'Pin', onSelect: () => changeGroup(set, id, (each) => kept(each, id)) }] : []),
    ...copyPathItems(path),
    ...set.moves(tab, group, split),
    ...(group.tabs.length > 1 ? [{ label: 'Close other tabs', onSelect: () => changeGroup(set, id, (each) => closedOthers(each, id)) }] : []),
    { label: 'Close', onSelect: () => changeGroup(set, id, (each) => closed(each, id)) },
    ...(group.tabs.length > 1 ? [{ label: 'Close all', onSelect: () => changeGroup(set, id, () => NO_GROUP) }] : []),
  ];
}
