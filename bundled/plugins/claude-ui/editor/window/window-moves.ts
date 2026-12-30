import type { MenuItem } from '@ortho-code/claude-ui-plugin-kit/app';
import type { DetachedFile, EditorWindowOpen, EditorWindowSummary } from './between-windows';

/** How a file is sent to an Editor window from where the code runs: straight to the Editor's windows in the main window, through the main window from one of its own. */
export type SendToWindow = (open: EditorWindowOpen) => void;

/** Send `file` with `send` to the Editor window `into`, or a new one, kept, a new window drawing it as its picks say; `moved` then takes the tab out of the set it leaves. */
export function moveToWindow(send: SendToWindow, file: DetachedFile, into: number | 'new', moved: () => void): void {
  send({ file, keep: true, spot: null, into });
  moved();
}

/** Move to new window, and Move to the window showing ‹its file› for each of `windows`, each a `moveToWindow`. */
export function windowMoves(send: SendToWindow, file: DetachedFile, windows: readonly EditorWindowSummary[], moved: () => void): MenuItem[] {
  return [
    { label: 'Move to new window', onSelect: () => moveToWindow(send, file, 'new', moved) },
    ...windows.map((each): MenuItem => ({ label: `Move to the window showing ${each.name}`, onSelect: () => moveToWindow(send, file, each.id, moved) })),
  ];
}
