import type { DetachedFile, EditorWindowSummary } from '../../../../shared/types';
import type { MenuItem } from '../../../ui/menu';

/** Send `file` to the Editor window `into`, or a new one, kept, a new window drawing it as its picks say; `moved` then takes the tab out of the set it leaves. */
export function moveToWindow(file: DetachedFile, into: number | 'new', moved: () => void): void {
  window.claudeUi.toEditorWindow({ file, keep: true, spot: null, into });
  moved();
}

/** Move to new window, and Move to the window showing ‹its file› for each of `windows`, each a `moveToWindow`. */
export function windowMoves(file: DetachedFile, windows: readonly EditorWindowSummary[], moved: () => void): MenuItem[] {
  return [
    { label: 'Move to new window', onSelect: () => moveToWindow(file, 'new', moved) },
    ...windows.map((each): MenuItem => ({ label: `Move to the window showing ${each.name}`, onSelect: () => moveToWindow(file, each.id, moved) })),
  ];
}
