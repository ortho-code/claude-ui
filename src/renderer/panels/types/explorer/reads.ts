import { CheckoutReads } from '@claude-ui/plugin-kit/app';

/**
 * THE EXPLORER'S READS of git, of folders and of a session's files, all made here, through one seam: by the app's bridge while the Explorer is part of the app.
 * Nothing else of the Explorer's reaches the app's bridge.
 */
export const reads = {
  diffSummary: (...args: Parameters<typeof window.claudeUi.diffSummary>) => window.claudeUi.diffSummary(...args),
  workingTree: (dir: string) => window.claudeUi.panelTree(dir),
  nestedRepositories: (dir: string) => window.claudeUi.nestedRepositories(dir),
  listFolder: (dir: string, inIgnored: boolean) => window.claudeUi.listFolder(dir, inIgnored),
  watchFolders: (owner: string, dirs: string[]) => window.claudeUi.watchFolders(owner, dirs),
  onFolderChanged: (heard: (dir: string) => void) => window.claudeUi.onFolderChanged(heard),
  sessionTouched: (session: string) => window.claudeUi.sessionTouched(session),
  diffBaseCandidates: (dir: string) => window.claudeUi.diffBaseCandidates(dir),
  diffBaseCount: (dir: string, ref: string) => window.claudeUi.diffBaseCount(dir, ref),
  diffBaseLayers: (dir: string) => window.claudeUi.diffBaseLayers(dir),
  setDiffBase: (...args: Parameters<typeof window.claudeUi.setDiffBase>) => window.claudeUi.setDiffBase(...args),
};

/** The Explorer's one set of checkout reads: one read of a checkout for every panel of it. */
export const checkoutReads = new CheckoutReads(() => reads);
