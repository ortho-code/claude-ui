import { fileDiff, tieToHost, pathCheckout, sessionFileDiff, summaryRead, workingTree, type HostApi } from '@claude-ui/plugin-kit/main';
import type { EditorUi } from './picks';
import type { EditorMainCalls } from './calls';
import { picksFile } from './main/picks';

/**
 * THE EDITOR'S MAIN CODE: what its window code asks of git and of a session's transcript, answered here on the app's Node with the app's own reads, the bases they measure from asked of the app, and the picks it keeps in its data folder.
 * Every call its window code makes is one of `EditorMainCalls`, by name, or `picks` and `keepPicks`.
 */

const calls: EditorMainCalls = {
  diffSummary: summaryRead,
  diffFile: fileDiff,
  sessionFileDiff,
  pathCheckout,
  workingTree,
};

export function activate(host: HostApi): void {
  tieToHost(host);
  picksFile.in(host.plugin.data);
  for (const [name, call] of Object.entries(calls)) host.window.handle(name, call as (...args: unknown[]) => unknown);
  host.window.handle('picks', () => picksFile.read());
  host.window.handle('keepPicks', (picks) => picksFile.change(() => picks as EditorUi));
}
