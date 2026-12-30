import type { BaseCandidate, BaseLayers, FolderListing, TouchedFile } from '@ortho-code/claude-ui-plugin-kit/main';

/** What the Explorer's main code answers its window code, by the name of each call: git's reads of a checkout's bases and the repositories inside it, a folder's listing and its watch, a session's files, and which folders are still there. */
export interface ExplorerMainCalls {
  /** The repositories inside `dir` its last scan found; null while none has ended. */
  knownRepositories(dir: string): string[] | null;
  /** Scan `dir` for the repositories inside it, ending once the scan has; `repositoriesFound` tells when they are others than before. */
  findRepositories(dir: string): Promise<void>;
  listFolder(dir: string, inIgnored: boolean): Promise<FolderListing>;
  /** Watch `dirs` for the panel `owner` names, in place of what it watched; none stops its watches. */
  watchFolders(owner: string, dirs: string[]): void;
  /** The files the session whose transcript is `transcript` read or changed with claude's file tools; none for a session claude has not written yet. */
  touched(transcript: string): Promise<TouchedFile[]>;
  diffBaseCandidates(dir: string): Promise<BaseCandidate[]>;
  diffBaseCount(dir: string, ref: string): Promise<number | null>;
  diffBaseLayers(dir: string): Promise<BaseLayers>;
  /** Keep `ref` as the base of the project the checkout at `dir` is in, or of the branch it has out; null clears it. */
  setDiffBase(dir: string, scope: 'branch' | 'project', ref: string | null): Promise<void>;
  /** Those of `dirs` still folders on disk. */
  folders(dirs: string[]): string[];
}

/** What the Explorer's main code tells its window code, by the name of each event. */
export interface ExplorerMainEvents {
  /** A folder it watches changed. */
  folderChanged(dir: string): void;
  /** A scan of `dir` found other repositories inside it than were known. */
  repositoriesFound(dir: string): void;
}
