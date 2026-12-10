import { keyOf, tabNameOf, type FileRef } from '../../../../shared/editor/refs';
import type { EditorWindowOpen, EditorWindowSummary } from '../../../../shared/types';
import type { AppApi } from '@claude-ui/plugin-kit/app';
import type { ToMain, ToWindow } from './window-messages';

/**
 * THE EDITOR'S WINDOWS OF ITS OWN, as its code in the main window keeps them: which files each holds, as each last said, so no two hold the same file, and where a file sent out goes.
 * The app makes, lists, raises and titles the windows (`app.windows`); what is in them is the Editor's.
 */

interface Held {
  tabs: FileRef[];
  shown: FileRef | null;
}

const held = new Map<number, Held>();
/** Windows asked for and not yet answered, by the key of the file each is made for, so a file sent again meanwhile goes to that window rather than a second. */
const opening = new Map<string, Promise<number>>();

let api: AppApi | null = null;
/** Told the windows, for the main window's own menus and its look for a holder: the Editor's store. */
let told: (windows: EditorWindowSummary[]) => void = () => undefined;
/** Where a file put back goes. */
let back: (ref: FileRef) => void = () => undefined;

const send = (to: number, message: ToWindow): void => api?.windows.send(to, message);

const summaries = (): EditorWindowSummary[] =>
  [...held].flatMap(([id, { tabs, shown }]) => {
    const named = shown ?? tabs[0];
    return named ? [{ id, name: tabNameOf(named), keys: tabs.map(keyOf) }] : [];
  });

/** Tell the main window's Editor every window, and each window every other one. */
function tell(): void {
  const all = summaries();
  told(all);
  for (const id of held.keys()) send(id, { kind: 'windows', windows: all.filter((each) => each.id !== id) });
}

/** Start keeping the Editor's windows, for its code in the main window: `onWindows` is told them, and `onBack` gets a file a window puts back. */
export function startEditorWindows(app: AppApi, onWindows: (windows: EditorWindowSummary[]) => void, onBack: (ref: FileRef) => void): void {
  api = app;
  told = onWindows;
  back = onBack;
  app.windows.on((message, from) => {
    if (from !== 'main') heard(message as ToMain, from);
  });
  // A window closed is gone from what the Editor keeps, and one listed but not yet heard from is kept with nothing in it.
  app.windows.watch(() => {
    const listed = new Set(app.windows.list().map((each) => each.id));
    for (const id of held.keys()) if (!listed.has(id)) held.delete(id);
    for (const id of listed) if (!held.has(id)) held.set(id, { tabs: [], shown: null });
    tell();
  });
}

function heard(message: ToMain, from: number): void {
  if (message.kind === 'tabs') {
    held.set(from, { tabs: message.refs, shown: message.shown });
    tell();
  } else if (message.kind === 'back') back(message.ref);
  else {
    // A file a window moves out leaves it now, so the look for a window holding it does not find the one it is leaving.
    const leaving = held.get(from);
    if (leaving) leaving.tabs = leaving.tabs.filter((tab) => keyOf(tab) !== keyOf(message.open.file.ref));
    void toEditorWindow(message.open);
  }
}

/** The window `request` goes to: the one holding its file, whatever `into` says; else the one `into` names, where it is still open; else, for `last`, the one focused last; none means a new one. */
function targetOf(request: EditorWindowOpen): number | undefined {
  const key = keyOf(request.file.ref);
  const holder = [...held].find(([, each]) => each.tabs.some((tab) => keyOf(tab) === key));
  if (holder) return holder[0];
  if (typeof request.into === 'number') return held.has(request.into) ? request.into : undefined;
  if (request.into !== 'last') return undefined;
  const focusedAt = new Map((api?.windows.list() ?? []).map((each) => [each.id, each.focusedAt]));
  // A window made and not yet listed has just been given the focus.
  return [...held.keys()].sort((a, b) => (focusedAt.get(b) ?? Infinity) - (focusedAt.get(a) ?? Infinity))[0];
}

/**
 * Open a file in an Editor window: the window holding it already, so no two hold the same file; else the window `request.into` names; else a new one, which shows the file it was opened with.
 * One sent to a window is raised without the focus, so a file sent from the main window leaves the keys where they were.
 */
export async function toEditorWindow(request: EditorWindowOpen): Promise<void> {
  if (!api) return;
  const key = keyOf(request.file.ref);
  const pending = opening.get(key);
  const target = pending ? await pending : targetOf(request);
  if (target !== undefined) {
    const each = held.get(target);
    if (each && !each.tabs.some((tab) => keyOf(tab) === key)) each.tabs = [...each.tabs, request.file.ref];
    send(target, { kind: 'open', file: request.file, keep: request.keep, spot: request.spot });
    api.windows.raise(target);
    return;
  }
  const made = api.windows.open({ title: tabNameOf(request.file.ref), data: request });
  opening.set(key, made);
  const id = await made;
  opening.delete(key);
  held.set(id, { tabs: [request.file.ref], shown: request.file.ref });
  tell();
}
