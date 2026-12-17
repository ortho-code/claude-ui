import { answerAll, fileDiff, tieToHost, pathCheckout, sessionFileDiff, type HostApi } from '@claude-ui/plugin-kit/main';
import type { EditorMainCalls } from './calls';
import { picksFile } from './main/picks';

/**
 * THE EDITOR'S MAIN CODE: what its window code asks of git and of a session's transcript, answered here on the app's Node with the app's own reads, and the picks it keeps in its data folder.
 * Every call its window code makes is one of `EditorMainCalls`, by name.
 */

const calls: EditorMainCalls = {
  picks: () => picksFile.read(),
  keepPicks: (picks) => picksFile.change(() => picks),
  diffFile: fileDiff,
  sessionFileDiff,
  pathCheckout,
};

export function activate(host: HostApi): void {
  tieToHost(host);
  picksFile.in(host.plugin.data);
  answerAll(host.window, calls);
}
