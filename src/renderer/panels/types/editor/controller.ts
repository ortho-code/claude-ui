import { store } from '../../../state/app';
import { allTabs } from '../../../rules/editor-tabs';
import { registerOpener } from '../../../plugins/openers';
import { editorTabsOnShow, openHere, openInEditor } from '../../../state/editor-tabs';
import type { Asks, DrawerEntry } from '../../contract';
import { hostOf } from '../builtin';
import { openPath } from './open-path';
import { EditorView } from './view';

/**
 * Where the Editor's one view is: held in the drawer over the terminal area while the tab on show has files open, and shown there while it is open.
 * Started with the window (renderer.ts), so the drawer works whatever the layout places.
 */

type DrawerAsks = Pick<Asks, 'holdInDrawer' | 'showInDrawer' | 'hideFromDrawer' | 'releaseFromDrawer' | 'drawerFullScreenButton'>;

let view: EditorView | null = null;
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
  // Opening a file opens the drawer itself (`editorDrawer`), and the terminal area it stands in is brought into view.
  view = new EditorView(asks.drawerFullScreenButton(), () => hostOf('claude').bringIntoView());
  store.watch(['editorDrawer', 'editorTabs', 'tabs', 'activeTab'], place);
  // Any change of the tab on show, a switch, a close, a new one, closes the drawer, so it never opens on its own on a tab whose files were left closed.
  store.watch(['activeTab'], () => store.set({ editorDrawer: false }));
  // An Editor window puts a file back as a kept tab of the session tab on show, in sight, as a file opened from the Explorer and kept would be, and never into another Editor window.
  window.claudeUi.onEditorFileReturned((ref) => openHere(ref, true));
  window.claudeUi.onEditorWindows((windows) => store.set({ editorWindows: windows }));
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
  if (store.get().editorDrawer) {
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
