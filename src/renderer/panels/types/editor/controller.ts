import { store } from '../../../state/app';
import { allTabs, editorDocked, editorTabsOnShow, openInEditor } from '../../../state/editor-tabs';
import type { Asks, DrawerEntry } from '../../contract';
import { EditorView } from './view';

/**
 * Where the Editor's one view is: docked in the Editor panel while it is docked and the layout has one to dock in, else held in the drawer over the terminal area while the tab on show has files open, and shown there while it is open.
 * Started with the window (renderer.ts), so the drawer works whatever the layout places; the Editor panel only lends its body to dock in (`dockIn`).
 */

type DrawerAsks = Pick<Asks, 'holdInDrawer' | 'showInDrawer' | 'hideFromDrawer' | 'releaseFromDrawer'>;

let view: EditorView | null = null;
/** The Editor panel's body, while one is mounted to dock in. */
let dock: { body: HTMLElement; fullScreen: HTMLButtonElement } | null = null;
let drawer: DrawerAsks | null = null;
/** Whether the drawer shows the view, as `place` last put it. */
let inDrawer = false;

/** The view on the drawer's rail: Files, with how many tabs the tab on show has open. */
const entry: DrawerEntry = {
  icon: 'file',
  label: 'Files',
  count: () => allTabs(editorTabsOnShow()).length,
  open: () => store.set({ editorDrawer: true }),
  close: () => store.set({ editorDrawer: false }),
};

/** Build the view and keep it where the store says, asking the terminal area for its drawer. */
export function startEditor(asks: DrawerAsks): void {
  drawer = asks;
  view = new EditorView();
  store.watch(['editorDrawer', 'editorUi', 'editorDock', 'editorTabs', 'tabs', 'activeTab'], place);
  // Any change of the tab on show, a switch, a close, a new one, closes the drawer, so it never opens on its own on a tab whose files were left closed.
  store.watch(['activeTab'], () => store.set({ editorDrawer: false }));
  // A file's own window puts its file back as a kept tab of the session tab on show, in sight, as a file opened from the Explorer and kept would be.
  window.claudeUi.onEditorFileReturned((ref) => openInEditor(ref, true));
  place();
}

/** The Editor panel lends its body to dock in, with its full-screen button for the view's head; null when it unmounts. */
export function dockIn(lent: { body: HTMLElement; fullScreen: HTMLButtonElement } | null): void {
  dock = lent;
  place();
}

function place(): void {
  if (!view || !drawer) return;
  const open = editorTabsOnShow().groups.length > 0;
  const docked = editorDocked() ? dock : null;
  // Off the drawer's rail while docked, or with nothing to show.
  if (docked !== null || !open) {
    inDrawer = false;
    drawer.releaseFromDrawer(view.el);
  } else drawer.holdInDrawer(view.el, entry);
  if (docked) {
    if (view.el.parentElement !== docked.body) docked.body.replaceChildren(view.el);
    view.setFullScreenButton(docked.fullScreen);
    return;
  }
  view.setFullScreenButton(null);
  if (!open) return;
  if (store.get().editorDrawer) {
    drawer.showInDrawer(view.el);
    // Opening the drawer takes the keys, as opening the history does.
    if (!inDrawer) view.focus();
    inDrawer = true;
  } else {
    drawer.hideFromDrawer(view.el);
    inDrawer = false;
  }
}
