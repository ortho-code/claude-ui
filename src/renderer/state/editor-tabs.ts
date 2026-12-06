import { keyOf, type FileRef } from '../../shared/editor/refs';
import { inGroupOf, NO_TABS, openedIn, type EditorGroup, type EditorTabs } from '../rules/editor-tabs';
import type { Spot } from '../rules/spots';
import { tabOnShow } from './views';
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

/** Change the group holding the tab `key`, in the set of the tab on show, by one of the rules. */
export function changeEditorGroup(key: string, change: (group: EditorGroup) => EditorGroup): void {
  changeEditorTabs((set) => inGroupOf(set, key, change));
}

/** Whether the Editor is docked now: docked by choice, with a panel in the layout to dock in. */
export function editorDocked(view = store.get()): boolean {
  return view.editorUi.docked && view.editorDock;
}

/** Open a file in the Editor for the tab on show, a preview unless `keep`, and put the Editor in sight: in the drawer while it is not docked; with `spot`, its line in sight too. */
export function openInEditor(ref: FileRef, keep: boolean, spot: Spot | null = null): void {
  changeEditorTabs((set) => openedIn(set, ref, keep));
  store.set({ ...(editorDocked() ? {} : { editorDrawer: true }), editorAsked: { key: keyOf(ref), spot } });
}
