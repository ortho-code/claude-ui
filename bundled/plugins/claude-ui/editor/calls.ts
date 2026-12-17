import type { DiffQuestion, DiffSummaryRead, FileDiff, PathCheckout, SessionFileDiff, WorkingTree } from '@claude-ui/plugin-kit/main';
import type { EditorUi } from './picks';

/** What the Editor's main code answers its window code, by the name of each call: git's reads of a checkout and a file, a file's changes from a session's transcript, and the picks it keeps for the next launch. */
export interface EditorMainCalls {
  /** How the Editor draws a diff, as kept at the last launch. */
  picks(): Promise<EditorUi>;
  keepPicks(picks: EditorUi): Promise<void>;
  diffSummary(dir: string, question: DiffQuestion): Promise<DiffSummaryRead>;
  diffFile(dir: string, against: string, file: string, from: string | null, context: number, ignoreWs: boolean): Promise<FileDiff>;
  /** The absolute path `file`'s changes since the session whose transcript is `transcript` first changed it. */
  sessionFileDiff(transcript: string, file: string, context: number, ignoreWs: boolean): Promise<SessionFileDiff>;
  pathCheckout(file: string): Promise<PathCheckout | null>;
  /** The git working tree at `dir`, as a fingerprint of what git reports there. */
  workingTree(dir: string): Promise<WorkingTree>;
}
