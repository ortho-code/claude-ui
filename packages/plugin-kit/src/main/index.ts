// What a plugin's main code is handed, as types: the host hands it at run time.
// Beside them, helpers its main code bundles: its window code's calls answered and events sent it, git and what a failed call said, a folder's repository, what git's diffs print read and their changed words marked, a file of the plugin's own in its data folder, and the tie that hands the lines these helpers log to the host and reads the kept bases from it.
export { answerAll, eventsTo, type HostApi, type MainEnd, type Named } from '../main-code.js';
export { tieToHost } from './ties.js';
export { failure, git } from './git.js';
export { resolveRepo } from './repo.js';
export { DataFile } from './data-file.js';
export { parseNameStatus, parseNumstat, parseUnified } from './parse.js';
export { markWords } from './words.js';
export type { DiffQuestion, FolderListing, DiffBases, DiffBase, KeptLayer, BaseLayers, DiffFile, DiffCounts, DiffSummary, FileDiff, SessionStart, TouchedFile, SessionFileDiff, PathCheckout, BaseCandidate } from '../diff.js';
export type { Exchange, ReplyPart, HistorySlice } from '../history.js';
