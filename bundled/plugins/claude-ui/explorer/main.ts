import { answerAll, eventsTo, tieToHost, resolveRepo, type HostApi } from '@ortho-code/claude-ui-plugin-kit/main';
import { branchOf, candidates, baseCount, baseLayers, touchedFiles } from '@ortho-code/claude-ui-plugin-kit/main/experimental';
import { statSync } from 'node:fs';
import type { ExplorerMainCalls, ExplorerMainEvents } from './calls';
import { FoundRepositories } from './found-repositories';
import { listFolder } from './main/folder';
import { FolderWatches } from './main/folder-watch';
import { nestedRepositories } from './main/nested';

/**
 * THE EXPLORER'S MAIN CODE: what its window code asks of git, of folders and of a session's transcript, answered here on the app's Node, folders with reads of its own and the rest with the plugin kit's, the bases they measure from asked of the app and kept through it, and which folders are still there.
 * A folder it watches is told back to its window code as `folderChanged`, and a folder whose repositories were found to be others than before as `repositoriesFound`.
 */

/** Whether `dir` is still a folder on disk: one that cannot be read for another reason than being gone counts as there, so its picks are kept. */
function isFolder(dir: string): boolean {
  try {
    return statSync(dir).isDirectory();
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    return code !== 'ENOENT' && code !== 'ENOTDIR';
  }
}

export function activate(host: HostApi): void {
  tieToHost(host);
  const watches = new FolderWatches((message) => host.log('warn', `watch: ${message}`));
  const tell = eventsTo<ExplorerMainEvents>(host.window);
  const found = new FoundRepositories(nestedRepositories, (dir) => tell('repositoriesFound', dir));
  const calls: ExplorerMainCalls = {
    knownRepositories: (dir) => found.of(dir),
    findRepositories: (dir) => found.find(dir),
    listFolder,
    watchFolders: (owner, dirs) => watches.set(owner, dirs, (dir) => tell('folderChanged', dir)),
    touched: (transcript) => (transcript ? touchedFiles(transcript) : Promise.resolve([])),
    diffBaseCandidates: candidates,
    diffBaseCount: baseCount,
    diffBaseLayers: baseLayers,
    // A base kept for the project the folder is in, or for the branch it has out; a detached checkout has no branch to keep one for.
    setDiffBase: async (dir, scope, ref) => {
      const [{ repoRoot }, branch] = await Promise.all([resolveRepo(dir), branchOf(dir)]);
      if (scope === 'branch' && branch === null) throw new Error('This checkout has no branch out, so a base cannot be kept for it.');
      await host.bases.keep(repoRoot, scope === 'branch' ? branch : null, ref);
    },
    // Which of these folders are still on disk, so the picks of a checkout whose folder is gone are forgotten.
    folders: (dirs) => dirs.filter(isFolder),
  };
  answerAll(host.window, calls);
}
