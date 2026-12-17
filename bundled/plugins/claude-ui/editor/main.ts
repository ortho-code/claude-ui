import { answerAll, fileDiff, tieToHost, pathCheckout, sessionFileDiff, summaryRead, workingTree, type HostApi } from '@claude-ui/plugin-kit/main';
import type { EditorMainCalls } from './calls';
import { picksFile } from './main/picks';

/**
 * THE EDITOR'S MAIN CODE: what its window code asks of git and of a session's transcript, answered here on the app's Node with the app's own reads, the bases they measure from asked of the app, and the picks it keeps in its data folder.
 * Every call its window code makes is one of `EditorMainCalls`, by name.
 */

const calls: EditorMainCalls = {
  picks: () => picksFile.read(),
  keepPicks: (picks) => picksFile.change(() => picks),
  diffSummary: summaryRead,
  diffFile: fileDiff,
  sessionFileDiff,
  pathCheckout,
  workingTree,
};

export function activate(host: HostApi): void {
  tieToHost(host);
  picksFile.in(host.plugin.data);
  answerAll(host.window, calls);
}
