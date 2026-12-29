// What a plugin's main code is handed, as types: the host hands it at run time.
// Beside them, the app's own helpers a plugin's main code bundles, so it runs the same code as the app rather than a copy: git, a folder's repository, a transcript read as it grows, its requests and replies as the history reads them, of it or of an older copy, and the files its tool calls name, git's failure in its own words, a file's diff and the bases a checkout's changes are measured from, which checkout a path is in, diffs parsed and their changed words marked, a session's files and a file's changes since the session first changed it, a folder's listing, its watch, and the repositories inside a folder, a file written whole one write at a time, a file of the plugin's own in its data folder, and the app's log, handed to the host.
// Each name is a binding of the kit's own rather than a re-export, so the check of the app's layers sees a plugin reach the kit, not the app's modules behind it.
import { answerAll as appAnswerAll, eventsTo as appEventsTo, type HostApi as appHostApi, type MainEnd as appMainEnd, type Named as appNamed } from '../../../../src/shared/plugins/main-protocol';
import { failure as appFailure, git as appGit } from '../../../../src/main/git';
import { resolveRepo as appResolveRepo } from '../../../../src/main/sessions/repo';
import { readAppended as appReadAppended, readHistory as appReadHistory, type TranscriptCursor as appTranscriptCursor } from '../../../../src/main/sessions/transcript';
import { readCopy as appReadCopy } from '../../../../src/main/sessions/superseded-copies';
import { NO_TRANSCRIPT as appNO_TRANSCRIPT } from '../../../../src/shared/sessions/history';
import { fileOfCall as appFileOfCall, fileToolCalls as appFileToolCalls } from '../../../../src/main/sessions/tool-calls';
import { log as appLog, logElsewhere as appLogElsewhere } from '../../../../src/main/logs/log';
import { writeFileAtomic as appWriteFileAtomic } from '../../../../src/main/files/atomic';
import { inTurn as appInTurn } from '../../../../src/main/files/queue';
import { DataFile as kitDataFile } from './data-file';
import { parseNameStatus as appParseNameStatus, parseNumstat as appParseNumstat, parseUnified as appParseUnified } from '../../../../src/shared/diff/parse';
import { markWords as appMarkWords } from '../../../../src/shared/diff/words';
import { fileDiff as appFileDiffRead, pathCheckout as appPathCheckoutRead } from '../../../../src/main/diff/read';
import { baseCount as appBaseCount, baseLayers as appBaseLayersRead, branchOf as appBranchOf, candidates as appCandidates, keepBasesFrom as appKeepBasesFrom, type KeptBasesSource as appKeptBasesSource } from '../../../../src/main/diff/bases';
import { sessionFileDiff as appSessionFileDiffRead } from '../../../../src/main/diff/session-file';
import { touchedFiles as appTouchedFiles } from '../../../../src/main/sessions/touched';
import { listFolder as appListFolder } from '../../../../src/main/files/folder';
import { tieToHost as appTieToHost } from '../../../../src/main/plugins/host-ties';
import { FolderWatches as appFolderWatches } from '../../../../src/main/files/folder-watch';
import { nestedRepositories as appNestedRepositories } from '../../../../src/main/diff/nested';

export type HostApi = appHostApi;
export type MainEnd = appMainEnd;
// Its window code's calls answered, and events sent it, by the names its own declaration of them gives.
export const answerAll = appAnswerAll;
export const eventsTo = appEventsTo;
export type Named<C> = appNamed<C>;
export const failure = appFailure;
export const git = appGit;
export const resolveRepo = appResolveRepo;
export const readAppended = appReadAppended;
export type TranscriptCursor = appTranscriptCursor;
export const readHistory = appReadHistory;
export const readCopy = appReadCopy;
// The history of a session with no transcript yet: empty, not an error.
export const NO_TRANSCRIPT = appNO_TRANSCRIPT;
export const fileOfCall = appFileOfCall;
export const fileToolCalls = appFileToolCalls;
export const log = appLog;
export const logElsewhere = appLogElsewhere;
export const writeFileAtomic = appWriteFileAtomic;
export const inTurn = appInTurn;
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
export const keepBasesFrom = appKeepBasesFrom;
export type KeptBasesSource = appKeptBasesSource;
export const sessionFileDiff = appSessionFileDiffRead;
export const touchedFiles = appTouchedFiles;
export const listFolder = appListFolder;
export const tieToHost = appTieToHost;
export const FolderWatches = appFolderWatches;
export type FolderWatches = appFolderWatches;
export const nestedRepositories = appNestedRepositories;
export type { DiffQuestion, FolderListing, DiffBases, DiffBase, KeptLayer, BaseLayers, DiffFile, DiffCounts, DiffSummary, FileDiff, SessionStart, TouchedFile, SessionFileDiff, PathCheckout, BaseCandidate } from '../diff.js';
export type { Exchange, ReplyPart, HistorySlice } from '../history.js';
