import type { Spot } from '@ortho-code/claude-ui-plugin-kit/app';
import type { EditorUi } from '../picks';
import type { FileRef } from '../refs';

/** A file for an Editor window of its own: the file, and how its diff is drawn there, a new window starting from these picks and then keeping its own. */
export interface DetachedFile {
  ref: FileRef;
  picks: EditorUi;
  /** The name of the session a file outside git or an artifact belongs to, which a window, holding files of any session, says in the tab's tooltip; null for a checkout's file, and for a session the main window does not know. */
  session: string | null;
  /** The transcript of the session it belongs to, by its path, which a window, knowing no sessions of its own, reads a session's file from; empty for a checkout's file, and for a session claude has not written yet. */
  transcript: string;
}

/** A file sent to an Editor window: as a preview unless `keep`, with `spot` brought into sight, into the window `into` names by its id, a new one, or the one last focused. */
export interface EditorWindowOpen {
  file: DetachedFile;
  keep: boolean;
  spot: Spot | null;
  into: number | 'new' | 'last';
}

/** An Editor window as another window lists it: its id, its name (the file it shows) and the keys of the files it holds. */
export interface EditorWindowSummary {
  id: number;
  name: string;
  keys: string[];
}
