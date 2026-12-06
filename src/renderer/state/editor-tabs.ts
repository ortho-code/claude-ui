import { keyOf, type FileRef, type Spot } from '../../shared/editor/refs';
import type { DetachedFile } from '../../shared/types';
import { allTabs, NO_TABS, openedIn, type EditorTabs } from '../rules/editor-tabs';
import { sessionLabel } from '../rules/sessions';
import { sessionById, tabOnShow } from './views';
import { store } from './app';

/** The Editor's tabs, one set per session tab (`editorTabs` in the store), changed by the rules of `rules/editor-tabs.ts` in the set of the tab on show. */

/** Whose set of the Editor's tabs is on show: the session of the tab on show, or '' while no tab is. */
export function editorSetKey(view = store.get()): string {
  return tabOnShow(view)?.session.id ?? '';
}

/** The Editor's tabs for the tab on show. */
export function editorTabsOnShow(view = store.get()): EditorTabs {
  return view.editorTabs.get(editorSetKey(view)) ?? NO_TABS;
}

/** Change the set of the tab on show by one of the rules; a rule that returns the set itself tells no one. */
export function changeEditorTabs(change: (set: EditorTabs) => EditorTabs): void {
  const view = store.get();
  const key = editorSetKey(view);
  const before = view.editorTabs.get(key) ?? NO_TABS;
  const next = change(before);
  if (next === before) return;
  const all = new Map(view.editorTabs);
  const none = next.groups.length === 0;
  if (none) all.delete(key);
  else all.set(key, next);
  // The last file closed takes the drawer with it, as nothing is left to show in it.
  store.set(none ? { editorTabs: all, editorDrawer: false } : { editorTabs: all });
}

/** Whether the Editor is docked now: docked by choice, with a panel in the layout to dock in. */
export function editorDocked(view = store.get()): boolean {
  return view.editorUi.docked && view.editorDock;
}

/**
 * Open a file, a preview unless `keep`, with `spot` brought into sight: in the Editor window holding it already; else, while the Editor is out of sight (not docked, its drawer closed), an Editor window is open and the Editor here does not hold the file for the tab on show, in the window last focused; else in the Editor here (`openHere`).
 */
export function openInEditor(ref: FileRef, keep: boolean, spot: Spot | null = null): void {
  const view = store.get();
  const key = keyOf(ref);
  const holder = view.editorWindows.find((each) => each.keys.includes(key));
  const here = allTabs(editorTabsOnShow(view)).some((tab) => tab.key === key);
  const away = !editorDocked(view) && !view.editorDrawer && view.editorWindows.length > 0 && !here;
  if (holder || away) window.claudeUi.toEditorWindow({ file: detachedFileOf(ref), keep, spot, into: holder?.id ?? 'last' });
  else openHere(ref, keep, spot);
}

/** `ref` as an Editor window gets it: drawn as the Editor draws a diff now, with the name of the session it belongs to where it belongs to one. */
export function detachedFileOf(ref: FileRef, view = store.get()): DetachedFile {
  const session = ref.kind === 'checkout' ? null : sessionById(ref.session, view);
  return { ref, picks: view.editorUi, session: session ? sessionLabel(session) : null };
}

/** Open a file in the Editor for the tab on show, a preview unless `keep`, and put the Editor in sight: in the drawer while it is not docked; with `spot`, its line in sight too. */
export function openHere(ref: FileRef, keep: boolean, spot: Spot | null = null): void {
  changeEditorTabs((set) => openedIn(set, ref, keep));
  store.set({ ...(editorDocked() ? {} : { editorDrawer: true }), editorAsked: { key: keyOf(ref), spot } });
}
