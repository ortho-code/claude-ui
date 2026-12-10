import type { DiffQuestion, DiffSummaryRead, FileDiff, PathCheckout, SessionFileDiff } from '../diff/types';
import type { WorkingTree } from '../panels';

/** What the Editor's main code reads for its window code, by the name of each call: git's reads of a checkout and a file, and a file's changes from a session's transcript; the picks it keeps are asked apart (`picks`, `keepPicks`). */
export interface EditorMainCalls {
  diffSummary(dir: string, question: DiffQuestion): Promise<DiffSummaryRead>;
  diffFile(dir: string, against: string, file: string, from: string | null, context: number, ignoreWs: boolean): Promise<FileDiff>;
  /** The absolute path `file`'s changes since the session whose transcript is `transcript` first changed it. */
  sessionFileDiff(transcript: string, file: string, context: number, ignoreWs: boolean): Promise<SessionFileDiff>;
  pathCheckout(file: string): Promise<PathCheckout | null>;
  /** The git working tree at `dir`, as a fingerprint of what git reports there. */
  workingTree(dir: string): Promise<WorkingTree>;
}
