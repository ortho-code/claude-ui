import type { FileDiff, PathCheckout, SessionFileDiff } from '@ortho-code/claude-ui-plugin-kit/main';
import type { EditorUi } from './picks';

/** What the Editor's main code answers its window code, by the name of each call: git's reads of a file and of where it is, a file's changes from a session's transcript, and the picks it keeps for the next launch. */
export interface EditorMainCalls {
  /** How the Editor draws a diff, as kept at the last launch. */
  picks(): Promise<EditorUi>;
  keepPicks(picks: EditorUi): Promise<void>;
  diffFile(dir: string, against: string, file: string, from: string | null, context: number, ignoreWs: boolean): Promise<FileDiff>;
  /** The absolute path `file`'s changes since the session whose transcript is `transcript` first changed it. */
  sessionFileDiff(transcript: string, file: string, context: number, ignoreWs: boolean): Promise<SessionFileDiff>;
  pathCheckout(file: string): Promise<PathCheckout | null>;
}
