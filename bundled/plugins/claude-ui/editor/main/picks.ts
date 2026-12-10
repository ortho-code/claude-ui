import { editorUiOf, type EditorUi } from '@claude-ui/plugin-kit/main';
import { DataFile } from './data-file';

/** How the Editor draws a diff, the view, whitespace and Changes only, kept for the next launch in its data folder. */
export const picksFile = new DataFile<EditorUi>('picks.json', editorUiOf);
