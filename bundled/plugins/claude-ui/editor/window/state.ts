import { allTabs, NO_TABS, openedIn, type EditorTabs } from './editor-tabs';
import { app } from './app';
import { toEditorWindow } from './editor-windows';
import type { Spot } from '@ortho-code/claude-ui-plugin-kit/app';
import { createStore } from '@ortho-code/claude-ui-plugin-kit/app/helpers';
import { DEFAULT_PICKS, type EditorUi } from '../picks';
import { keyOf, type FileRef } from '../refs';
import type { DetachedFile, EditorWindowSummary } from './between-windows';
import { transcriptOf } from './reads';

/** THE EDITOR'S STATE, in a store of its own: its tabs, one set per session tab, changed by the rules of `editor-tabs.ts` in the set of the tab on show, the drawer, a file asked into sight, and its windows; and how it draws a diff; the session on show it reads through the API it was started with. */
export interface EditorState {
  /**
   * Session id -> the files open in the Editor while its tab is on show, and the one on show among them; under '' while no tab is.
   * In memory only, so a restart opens none; a session's set goes with it when `/clear` starts a new one in its tab.
   */
  tabs: ReadonlyMap<string, EditorTabs>;
  /** Whether the drawer over the terminal area shows the Editor; in memory only. */
  drawer: boolean;
  /** A file just opened in the Editor, in the tab `key`, to put in sight, with the spot to bring into sight once it is drawn where a link with a line number or a heading asks one; taken by the Editor's view, which then clears it. */
  asked: { key: string; spot: Spot | null } | null;
  /** The Editor windows of their own, with the files each holds, as main last told of them; empty until it has. */
  windows: readonly EditorWindowSummary[];
  /** How a diff is drawn: the view, whitespace, Changes only; kept by the Editor's main code for the next launch, the defaults until it has said them. */
  picks: EditorUi;
}

export const editorStore = createStore<EditorState>({ tabs: new Map(), drawer: false, asked: null, windows: [], picks: DEFAULT_PICKS });

/** Whose set of the Editor's tabs is on show: the session of the tab on show, or '' while no tab is. */
export function editorSetKey(): string {
  return app().sessions.shown()?.id ?? '';
}

/** The Editor's tabs for the tab on show. */
export function editorTabsOnShow(): EditorTabs {
  return editorStore.get().tabs.get(editorSetKey()) ?? NO_TABS;
}

/** Change the set of the tab on show by one of the rules; a rule that returns the set itself tells no one. */
export function changeEditorTabs(change: (set: EditorTabs) => EditorTabs): void {
  const key = editorSetKey();
  const { tabs } = editorStore.get();
  const before = tabs.get(key) ?? NO_TABS;
  const next = change(before);
  if (next === before) return;
  const all = new Map(tabs);
  const none = next.groups.length === 0;
  if (none) all.delete(key);
  else all.set(key, next);
  // The last file closed takes the drawer with it, as nothing is left to show in it.
  editorStore.set(none ? { tabs: all, drawer: false } : { tabs: all });
}

/**
 * Open a file, a preview unless `keep`, with `spot` brought into sight: in the Editor window holding it already; else, while the Editor is out of sight (its drawer closed), an Editor window is open and the Editor here does not hold the file for the tab on show, in the window last focused; else in the Editor here (`openHere`).
 */
export function openInEditor(ref: FileRef, keep: boolean, spot: Spot | null = null): void {
  const { windows, drawer } = editorStore.get();
  const key = keyOf(ref);
  const holder = windows.find((each) => each.keys.includes(key));
  const here = allTabs(editorTabsOnShow()).some((tab) => tab.key === key);
  const away = !drawer && windows.length > 0 && !here;
  if (holder || away) void toEditorWindow({ file: detachedFileOf(ref), keep, spot, into: holder?.id ?? 'last' });
  else openHere(ref, keep, spot);
}

/** `ref` as an Editor window gets it: drawn as the Editor draws a diff now, with the name of the session it belongs to where it belongs to one. */
export function detachedFileOf(ref: FileRef): DetachedFile {
  return ref.kind === 'checkout' ? { ref, picks: editorStore.get().picks, session: null, transcript: '' } : { ref, picks: editorStore.get().picks, session: app().sessions.byId(ref.session)?.title ?? null, transcript: transcriptOf(ref.session) };
}

/** Open a file in the Editor for the tab on show, a preview unless `keep`, and put the Editor in sight in the drawer; with `spot`, its line in sight too. */
export function openHere(ref: FileRef, keep: boolean, spot: Spot | null = null): void {
  changeEditorTabs((set) => openedIn(set, ref, keep));
  editorStore.set({ drawer: true, asked: { key: keyOf(ref), spot } });
}
