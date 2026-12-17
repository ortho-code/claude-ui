import type { BaseCandidate, BaseLayers, ChangesRead, DiffQuestion, FolderListing, TouchedFile, WorkingTree } from '@claude-ui/plugin-kit/app';
import { callsTo, CheckoutReads, eventsFrom } from '@claude-ui/plugin-kit/app/helpers';
import type { ExplorerMainCalls, ExplorerMainEvents } from '../calls';
import { app } from './app';

/** Call a method of the Explorer's main code. */
const call = callsTo<ExplorerMainCalls>(() => app().main);

/** Hear an event the Explorer's main code sends. */
const hear = eventsFrom<ExplorerMainEvents>(() => app().main);

/**
 * THE EXPLORER'S READS of git, of folders and of a session's files, all made here, through one seam: by its main code.
 * A session's files are asked by its id and answered from its transcript.
 */
export const reads = {
  diffSummary: (dir: string, question: DiffQuestion): Promise<ChangesRead> => call('diffSummary', dir, question),
  workingTree: (dir: string): Promise<WorkingTree> => call('workingTree', dir),
  nestedRepositories: (dir: string): Promise<string[]> => call('nestedRepositories', dir),
  listFolder: (dir: string, inIgnored: boolean): Promise<FolderListing> => call('listFolder', dir, inIgnored),
  // A watch that fails leaves main watching the set it had before, until the window asks for a different set.
  watchFolders: (owner: string, dirs: string[]) => void call('watchFolders', owner, dirs).catch(() => undefined),
  onFolderChanged: (heard: (dir: string) => void) => void hear('folderChanged', heard),
  /** Its main code started again, with no folder watched. */
  onMainRestart: (heard: () => void) => void app().main.onRestart(heard),
  sessionTouched: (session: string): Promise<TouchedFile[]> => call('touched', app().sessions.byId(session)?.transcript ?? ''),
  diffBaseCandidates: (dir: string): Promise<BaseCandidate[]> => call('diffBaseCandidates', dir),
  diffBaseCount: (dir: string, ref: string): Promise<number | null> => call('diffBaseCount', dir, ref),
  diffBaseLayers: (dir: string): Promise<BaseLayers> => call('diffBaseLayers', dir),
  setDiffBase: (dir: string, scope: 'branch' | 'project', ref: string | null): Promise<void> => call('setDiffBase', dir, scope, ref),
  /** Which of `dirs` are still folders on disk. */
  folders: (dirs: string[]): Promise<string[]> => call('folders', dirs),
};

/** The Explorer's one set of checkout reads: one read of a checkout for every panel of it. */
export const checkoutReads = new CheckoutReads(() => reads);
