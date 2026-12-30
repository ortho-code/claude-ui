import type { BaseCandidate, BaseLayers, FolderListing, TouchedFile } from '@ortho-code/claude-ui-plugin-kit/app';
import { callsTo, eventsFrom } from '@ortho-code/claude-ui-plugin-kit/app/helpers';
import type { ExplorerMainCalls, ExplorerMainEvents } from '../calls';
import { app } from './app';

/** Call a method of the Explorer's main code. */
const call = callsTo<ExplorerMainCalls>(() => app().main);

/** Hear an event the Explorer's main code sends. */
const hear = eventsFrom<ExplorerMainEvents>(() => app().main);

/**
 * THE EXPLORER'S READS of a checkout's bases and the repositories inside it, of folders and of a session's files, all made here, through one seam: by its main code; a checkout's changes it reads through the app (`app.checkouts`).
 * A session's files are asked by its id and answered from its transcript.
 */
export const reads = {
  knownRepositories: (dir: string): Promise<string[] | null> => call('knownRepositories', dir),
  // A scan that cannot be asked for is asked again by the next hourly ask while the panel is shown, by the next pick of Find repositories again, or, while nothing is kept for the folder, by the next read.
  findRepositories: (dir: string): Promise<void> => call('findRepositories', dir).catch(() => undefined),
  onRepositoriesFound: (heard: (dir: string) => void) => void hear('repositoriesFound', heard),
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
