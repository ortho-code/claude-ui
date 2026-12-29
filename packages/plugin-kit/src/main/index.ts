// What a plugin's main code is handed, as types: the host hands it at run time.
// Beside them, the app's own helpers a plugin's main code bundles, so it runs the same code as the app rather than a copy: git, a folder's repository, a transcript's requests and replies as the history reads them, of it or of an older copy, git's failure in its own words, a file's diff and the bases a checkout's changes are measured from, which checkout a path is in, diffs parsed and their changed words marked, a session's files and a file's changes since the session first changed it, a file of the plugin's own in its data folder, and the tie that hands the lines these helpers log, and the bases they ask for, to the host.
// Each name is a binding of the kit's own rather than a re-export, so the check of the app's layers sees a plugin reach the kit, not the app's modules behind it.
import { answerAll as appAnswerAll, eventsTo as appEventsTo, type HostApi as appHostApi, type MainEnd as appMainEnd, type Named as appNamed } from '../../../../src/shared/plugins/main-protocol';
import { failure as appFailure, git as appGit } from '../../../../src/main/git';
import { resolveRepo as appResolveRepo } from '../../../../src/main/sessions/repo';
import { readHistory as appReadHistory } from '../../../../src/main/sessions/transcript';
import { readCopy as appReadCopy } from '../../../../src/main/sessions/superseded-copies';
import { NO_TRANSCRIPT as appNO_TRANSCRIPT } from '../../../../src/shared/sessions/history';
import { DataFile as kitDataFile } from './data-file';
import { parseNameStatus as appParseNameStatus, parseNumstat as appParseNumstat, parseUnified as appParseUnified } from '../../../../src/shared/diff/parse';
import { markWords as appMarkWords } from '../../../../src/shared/diff/words';
import { fileDiff as appFileDiffRead, pathCheckout as appPathCheckoutRead } from '../../../../src/main/diff/read';
import { baseCount as appBaseCount, baseLayers as appBaseLayersRead, branchOf as appBranchOf, candidates as appCandidates } from '../../../../src/main/diff/bases';
import { sessionFileDiff as appSessionFileDiffRead } from '../../../../src/main/diff/session-file';
import { touchedFiles as appTouchedFiles } from '../../../../src/main/sessions/touched';
import { tieToHost as appTieToHost } from '../../../../src/main/plugins/host-ties';

export type HostApi = appHostApi;
export type MainEnd = appMainEnd;
// Its window code's calls answered, and events sent it, by the names its own declaration of them gives.
export const answerAll = appAnswerAll;
export const eventsTo = appEventsTo;
export type Named<C> = appNamed<C>;
export const failure = appFailure;
export const git = appGit;
export const resolveRepo = appResolveRepo;
export const readHistory = appReadHistory;
export const readCopy = appReadCopy;
// The history of a session with no transcript yet: empty, not an error.
export const NO_TRANSCRIPT = appNO_TRANSCRIPT;
// A file of the plugin's own in its data folder, read and written whole.
export const DataFile = kitDataFile;
export type DataFile<T> = kitDataFile<T>;
export const parseNameStatus = appParseNameStatus;
export const parseNumstat = appParseNumstat;
export const parseUnified = appParseUnified;
export const markWords = appMarkWords;
export const fileDiff = appFileDiffRead;
export const pathCheckout = appPathCheckoutRead;
export const baseCount = appBaseCount;
export const baseLayers = appBaseLayersRead;
export const branchOf = appBranchOf;
export const candidates = appCandidates;
export const sessionFileDiff = appSessionFileDiffRead;
export const touchedFiles = appTouchedFiles;
export const tieToHost = appTieToHost;
export type { DiffQuestion, FolderListing, DiffBases, DiffBase, KeptLayer, BaseLayers, DiffFile, DiffCounts, DiffSummary, FileDiff, SessionStart, TouchedFile, SessionFileDiff, PathCheckout, BaseCandidate } from '../diff.js';
export type { Exchange, ReplyPart, HistorySlice } from '../history.js';
