import { allTabs, shownTab } from './editor-tabs';
import { pathOf, type CheckoutFileRef, type FileRef } from '../../../../shared/editor/refs';
import type { FileComparison, ShownFile } from '../../../../shared/opening';
import type { AppApi } from '@claude-ui/plugin-kit/app';
import type { PluginWindow } from '../../../../shared/plugins/window';
import { BUILT_IN_PLUGINS } from '../../../../shared/plugins/windows';
import { startedWith } from './app';
import { startEditorWindow } from './detached';
import { startEditorWindows } from './editor-windows';
import { editorStore, editorTabsOnShow, openHere, openInEditor } from './state';
import { openPath } from './open-path';
import { EditorView } from './view';
import type { DrawerEntry } from '@claude-ui/plugin-kit/app';

/**
 * Where the Editor's one view is: held in the drawer over the terminal area while the tab on show has files open, and shown there while it is open.
 * Started with the window (renderer.ts), so the drawer works whatever the layout places.
 */


let view: EditorView | null = null;
let drawer: AppApi['drawer'] | null = null;
/** What takes the view off the drawer's rail, while it is held there. */
let release: (() => void) | null = null;
/** What stops `place` hearing the Editor's own store. */
let stopWatch: (() => void) | null = null;
/** Whether the drawer shows the view, as `place` last put it. */
let inDrawer = false;

/** The Editor as the window knows a plugin with window code: the app ships it, and it opens every file and every link's page. */
export const EDITOR: PluginWindow = {
  name: BUILT_IN_PLUGINS[0]!,
  title: 'Editor',
  requires: [],
  revision: 'built-in',
  base: '',
  window: { entry: '', styles: [], api: 0 },
  opens: { file: ['*'], page: true },
  bundled: true,
  panelTypes: [],
  main: false,
  tokens: {},
};

/** The view on the drawer's rail: Files, with how many tabs the tab on show has open. */
const entry: DrawerEntry = {
  icon: 'file',
  label: 'Files',
  count: () => allTabs(editorTabsOnShow()).length,
  open: () => editorStore.set({ drawer: true }),
  close: () => editorStore.set({ drawer: false }),
};

/** Build the view and keep it where the store says, in the drawer over the terminal area, reaching the app through `app`. */
export function startEditor(app: AppApi): void {
  startedWith(app);
  // In a window of its own, the Editor is that window's files, and nothing of the main window's.
  if (app.windows.self !== 'main') {
    startEditorWindow(app);
    return;
  }
  drawer = app.drawer;
  // Opening a file opens the drawer itself (`drawer` in the Editor's store), and the terminal area it stands in is brought into view.
  view = new EditorView(app.drawer.fullScreenButton(), () => app.drawer.bringIntoView());
  stopWatch = editorStore.watch(['drawer', 'tabs'], place);
  app.sessions.watch(['onShow'], place);
  // Any change of the session on show, a switch, a close, a new one, closes the drawer, so it never opens on its own on a tab whose files were left closed.
  let onShow = app.sessions.onShow()?.id ?? null;
  app.sessions.watch(['onShow'], () => {
    const now = app.sessions.onShow()?.id ?? null;
    if (now !== onShow) editorStore.set({ drawer: false });
    onShow = now;
  });
  // An Editor window puts a file back as a kept tab of the session tab on show, in sight, as a file opened from the Explorer and kept would be, and never into another Editor window.
  startEditorWindows(app, (windows) => editorStore.set({ windows }), (ref) => openHere(ref, true));
  // The Editor opens every file and every link's page pressed anywhere; a page as a kept tab, since a press on a link is a choice.
  app.open.register('file', (file) => (file.diff ? openInEditor(compared(file.path, file.diff), file.keep, file.spot) : void openPath(file.path, file.keep, file.spot, file.session ?? undefined)));
  // Which file it shows for the tab on show, for a list to mark its row.
  const say = (): void => app.open.showing(shownFileOf(shownTab(editorTabsOnShow())?.ref));
  editorStore.watch(['tabs'], say);
  app.sessions.watch(['onShow'], say);
  app.open.register('page', (page) => openInEditor(page, true));
  place();
}

/** Stop the Editor, switched off for the run: the app takes back what it registered through its API, and this what it holds of its own, so a change to its store no longer puts it in the drawer. */
export function stopEditor(): void {
  stopWatch?.();
  stopWatch = null;
  release = null;
  view = null;
}

/** A file a list of a checkout's changed files opened, as the Editor shows it: compared as the list read it, stepping through the list's files. */
function compared(path: string, diff: FileComparison): CheckoutFileRef {
  const relative = path.slice(diff.root.length + 1);
  const step = diff.files.find((each) => each.root === diff.root && each.file.path === relative);
  if (!step) throw new Error(`${path} is not among the files its list gave`);
  return { kind: 'checkout', root: diff.root, file: step.file, diff: { question: diff.question, against: diff.against }, files: diff.files };
}

/** The file a tab shows, as a list marks it: a checkout's file within its checkout, a session's file within none; a page is no file a list holds. */
function shownFileOf(ref: FileRef | undefined): ShownFile | null {
  if (ref?.kind === 'checkout') return { path: pathOf(ref), root: ref.root };
  return ref?.kind === 'session' ? { path: ref.path, root: null } : null;
}

function place(): void {
  if (!view || !drawer) return;
  // Off the drawer's rail with nothing to show.
  if (editorTabsOnShow().groups.length === 0) {
    inDrawer = false;
    release?.();
    release = null;
    return;
  }
  release ??= drawer.hold(view.el, entry);
  if (editorStore.get().drawer) {
    drawer.show(view.el);
    // Opening the drawer takes the keys, as opening the history does.
    if (!inDrawer) {
      view.focus();
      view.shown();
    }
    inDrawer = true;
  } else {
    drawer.hide(view.el);
    inDrawer = false;
  }
}
