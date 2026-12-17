/** How a file's diff is drawn: split once the panel is wide enough and unified below that, or one of the two whatever the width. */
export type DiffView = 'fit' | 'split' | 'unified';

export const DIFF_VIEWS: readonly DiffView[] = ['fit', 'split', 'unified'];

/** What the window keeps of the Editor: one per window, whatever the layout places. */
export interface EditorUi {
  view: DiffView;
  /** Changes that only touch whitespace left out of a file's diff. */
  ignoreWs: boolean;
  /** A file's unchanged lines folded back to a few around each change, where the whole file is shown otherwise. */
  changesOnly: boolean;
}

export const DEFAULT_PICKS: EditorUi = { view: 'fit', ignoreWs: false, changesOnly: false };

const isDiffView = (value: unknown): value is DiffView => DIFF_VIEWS.includes(value as DiffView);

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** How the Editor draws a diff, as kept: each pick that is not of its kind takes its default. */
export function editorUiOf(raw: unknown): EditorUi {
  const editor = isObject(raw) ? raw : {};
  const bool = (value: unknown, fallback: boolean): boolean => (typeof value === 'boolean' ? value : fallback);
  return { view: isDiffView(editor.view) ? editor.view : DEFAULT_PICKS.view, ignoreWs: bool(editor.ignoreWs, DEFAULT_PICKS.ignoreWs), changesOnly: bool(editor.changesOnly, DEFAULT_PICKS.changesOnly) };
}
