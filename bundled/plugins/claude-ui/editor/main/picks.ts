import { editorUiOf, type EditorUi } from '../picks';
import { DataFile } from '@ortho-code/claude-ui-plugin-kit/main';

/** How the Editor draws a diff, the view, whitespace and Changes only, kept for the next launch in its data folder. */
export const picksFile = new DataFile<EditorUi>('picks.json', editorUiOf, 'editor');
