import type { BaseCandidate, BaseLayers, ChangesRead, DiffQuestion, FolderListing, TouchedFile, WorkingTree } from '@claude-ui/plugin-kit/app';
import { CheckoutReads } from '@claude-ui/plugin-kit/app/helpers';
import { app } from './app';

/** Call `method` of the Explorer's main code. */
const call = <T>(method: string, ...args: unknown[]): Promise<T> => app().main.call(method, ...args) as Promise<T>;

/**
 * THE EXPLORER'S READS of git, of folders and of a session's files, all made here, through one seam: by its main code.
 * A session's files are asked by its id and answered from its transcript.
 */
export const reads = {
  diffSummary: (dir: string, question: DiffQuestion) => call<ChangesRead>('diffSummary', dir, question),
  workingTree: (dir: string) => call<WorkingTree>('workingTree', dir),
  nestedRepositories: (dir: string) => call<string[]>('nestedRepositories', dir),
  listFolder: (dir: string, inIgnored: boolean) => call<FolderListing>('listFolder', dir, inIgnored),
  // A watch that fails leaves main watching the set it had before, until the window asks for a different set.
  watchFolders: (owner: string, dirs: string[]) => void call('watchFolders', owner, dirs).catch(() => undefined),
  onFolderChanged: (heard: (dir: string) => void) => void app().main.on('folderChanged', (dir) => heard(dir as string)),
  /** Its main code started again, with no folder watched. */
  onMainRestart: (heard: () => void) => void app().main.onRestart(heard),
  sessionTouched: (session: string) => call<TouchedFile[]>('touched', app().sessions.byId(session)?.transcript ?? ''),
  diffBaseCandidates: (dir: string) => call<BaseCandidate[]>('diffBaseCandidates', dir),
  diffBaseCount: (dir: string, ref: string) => call<number | null>('diffBaseCount', dir, ref),
  diffBaseLayers: (dir: string) => call<BaseLayers>('diffBaseLayers', dir),
  setDiffBase: (dir: string, scope: 'branch' | 'project', ref: string | null) => call<undefined>('setDiffBase', dir, scope, ref),
  /** Which of `dirs` are still folders on disk. */
  folders: (dirs: string[]) => call<string[]>('folders', dirs),
};

/** The Explorer's one set of checkout reads: one read of a checkout for every panel of it. */
export const checkoutReads = new CheckoutReads(() => reads);
