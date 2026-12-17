import type { BaseCandidate, BaseLayers, DiffQuestion, DiffSummaryRead, FolderListing, TouchedFile, WorkingTree } from '@claude-ui/plugin-kit/main';

/** What the Explorer's main code answers its window code, by the name of each call: git's reads of a checkout, its bases and the repositories inside it, a folder's listing and its watch, a session's files, and which folders are still there. */
export interface ExplorerMainCalls {
  diffSummary(dir: string, question: DiffQuestion): Promise<DiffSummaryRead>;
  workingTree(dir: string): Promise<WorkingTree>;
  nestedRepositories(dir: string): Promise<string[]>;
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
}
