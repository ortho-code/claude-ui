import { store } from '../../../state/app';
import { allTabs } from '../../../rules/editor-tabs';
import { registerOpener } from '../../../plugins/openers';
import { editorStore, editorTabsOnShow, openHere, openInEditor } from './state';
import type { Asks, DrawerEntry } from '../../contract';
import { openPath } from './open-path';
import { EditorView } from './view';

/**
 * Where the Editor's one view is: held in the drawer over the terminal area while the tab on show has files open, and shown there while it is open.
 * Started with the window (renderer.ts), so the drawer works whatever the layout places.
 */

/** The drawer over the terminal area as the Editor uses it: its asks, and bringing the terminal area it stands in into view. */
type Drawer = Pick<Asks, 'holdInDrawer' | 'showInDrawer' | 'hideFromDrawer' | 'releaseFromDrawer' | 'drawerFullScreenButton'> & { bringIntoView(): void };

let view: EditorView | null = null;
let drawer: Drawer | null = null;
/** Whether the drawer shows the view, as `place` last put it. */
let inDrawer = false;

/** The view on the drawer's rail: Files, with how many tabs the tab on show has open. */
const entry: DrawerEntry = {
  icon: 'file',
  label: 'Files',
  count: () => allTabs(editorTabsOnShow()).length,
  open: () => editorStore.set({ drawer: true }),
  close: () => editorStore.set({ drawer: false }),
};

/** Build the view and keep it where the store says, in `given`, the drawer over the terminal area. */
export function startEditor(given: Drawer): void {
  drawer = given;
  // Opening a file opens the drawer itself (`drawer` in the Editor's store), and the terminal area it stands in is brought into view.
  view = new EditorView(given.drawerFullScreenButton(), () => given.bringIntoView());
  editorStore.watch(['drawer', 'tabs'], place);
  store.watch(['tabs', 'activeTab'], place);
  // Any change of the tab on show, a switch, a close, a new one, closes the drawer, so it never opens on its own on a tab whose files were left closed.
  store.watch(['activeTab'], () => editorStore.set({ drawer: false }));
  // An Editor window puts a file back as a kept tab of the session tab on show, in sight, as a file opened from the Explorer and kept would be, and never into another Editor window.
  window.claudeUi.onEditorFileReturned((ref) => openHere(ref, true));
  window.claudeUi.onEditorWindows((windows) => editorStore.set({ windows }));
  // The Editor opens every file and every link's page pressed anywhere; a page as a kept tab, since a press on a link is a choice.
  registerOpener('file', (file) => void openPath(file.path, file.keep, file.spot, file.session ?? undefined));
  registerOpener('page', (page) => openInEditor(page, true));
  place();
}

function place(): void {
  if (!view || !drawer) return;
  // Off the drawer's rail with nothing to show.
  if (editorTabsOnShow().groups.length === 0) {
    inDrawer = false;
    drawer.releaseFromDrawer(view.el);
    return;
  }
  drawer.holdInDrawer(view.el, entry);
  if (editorStore.get().drawer) {
    drawer.showInDrawer(view.el);
    // Opening the drawer takes the keys, as opening the history does.
    if (!inDrawer) {
      view.focus();
      view.shown();
    }
    inDrawer = true;
  } else {
    drawer.hideFromDrawer(view.el);
    inDrawer = false;
  }
}
