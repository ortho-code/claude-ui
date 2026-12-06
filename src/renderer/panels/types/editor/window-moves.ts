import type { DetachedFile, EditorWindowSummary } from '../../../../shared/types';
import type { MenuItem } from '../../../ui/menu';

/**
 * Move to new window, and Move to the window showing ‹its file› for each of `windows`: each sends `file` there, kept, a new window drawing it as its picks say, and `moved` then takes the tab out of the set it leaves.
 */
export function windowMoves(file: DetachedFile, windows: readonly EditorWindowSummary[], moved: () => void): MenuItem[] {
  const send = (into: number | 'new'): void => {
    window.claudeUi.toEditorWindow({ file, keep: true, spot: null, into });
    moved();
  };
  return [
    { label: 'Move to new window', onSelect: () => send('new') },
    ...windows.map((each): MenuItem => ({ label: `Move to the window showing ${each.name}`, onSelect: () => send(each.id) })),
  ];
}
