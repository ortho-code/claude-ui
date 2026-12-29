// Helpers a plugin's main code bundles that may change in any version: the bases a checkout's changes are measured from, a file's diff and which checkout a path is in, and what a session's transcript says of its files and its requests.
export { baseCount, baseLayers, branchOf, candidates } from './bases.js';
export { fileDiff, pathCheckout } from './diff.js';
export { sessionFileDiff } from './session-file.js';
export { touchedFiles } from './touched.js';
export { readHistory } from './transcript.js';
export { readCopy } from './copies.js';
// The history of a session with no transcript yet: empty, not an error.
export { NO_TRANSCRIPT } from './history-read.js';
