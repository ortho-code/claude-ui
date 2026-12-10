import type { FileRef } from '../../../../shared/editor/refs';
import type { Spot } from '../../../../shared/opening';
import type { DetachedFile, EditorWindowOpen, EditorWindowSummary } from '../../../../shared/types';

/** What the Editor in one of its windows tells the Editor in the main window: a file it moves on to another window, the files it holds now and the one on show, and a file it puts back. */
export type ToMain = { kind: 'to-window'; open: EditorWindowOpen } | { kind: 'tabs'; refs: FileRef[]; shown: FileRef | null } | { kind: 'back'; ref: FileRef };

/** What the Editor in the main window tells the Editor in one of its windows: a file to open there, and every other window, for its tab menu's moves. */
export type ToWindow = { kind: 'open'; file: DetachedFile; keep: boolean; spot: Spot | null } | { kind: 'windows'; windows: EditorWindowSummary[] };
