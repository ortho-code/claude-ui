import { branchOf, candidates, baseCount, baseLayers, FolderWatches, listFolder, tieToHost, nestedRepositories, resolveRepo, summaryRead, touchedFiles, workingTree, type HostApi } from '@claude-ui/plugin-kit/main';
import { statSync } from 'node:fs';

/**
 * THE EXPLORER'S MAIN CODE: what its window code asks of git, of folders and of a session's transcript, answered here on the app's Node with the app's own reads, the bases they measure from asked of the app and kept through it, and which folders are still there.
 * A folder it watches is told back to its window code as `folderChanged`.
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
  const watches = new FolderWatches();
  const calls: Record<string, (...args: never[]) => unknown> = {
    diffSummary: summaryRead,
    workingTree,
    nestedRepositories,
    listFolder,
    watchFolders: (owner: string, dirs: string[]) => watches.set(owner, dirs, (dir) => host.window.send('folderChanged', dir)),
    touched: (transcript: string) => (transcript ? touchedFiles(transcript) : Promise.resolve([])),
    diffBaseCandidates: candidates,
    diffBaseCount: baseCount,
    diffBaseLayers: baseLayers,
    // A base kept for the project the folder is in, or for the branch it has out; a detached checkout has no branch to keep one for.
    setDiffBase: async (dir: string, scope: 'branch' | 'project', ref: string | null) => {
      const [{ repoRoot }, branch] = await Promise.all([resolveRepo(dir), branchOf(dir)]);
      if (scope === 'branch' && branch === null) throw new Error('This checkout has no branch out, so a base cannot be kept for it.');
      await host.bases.keep(repoRoot, scope === 'branch' ? branch : null, ref);
    },
    // Which of these folders are still on disk, so the picks of a checkout whose folder is gone are forgotten.
    folders: (dirs: string[]) => dirs.filter(isFolder),
  };
  for (const [name, call] of Object.entries(calls)) host.window.handle(name, call as (...args: unknown[]) => unknown);
}
