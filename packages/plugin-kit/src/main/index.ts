// What a plugin's main code is handed, as types: the host hands it at run time.
// Beside them, the app's own helpers a plugin's main code bundles, so it runs the same code as the app rather than a copy: git, a folder's repository, a transcript read as it grows and the files its tool calls name, a checkout's changes, a file's diff and the bases it is measured from, a session's files and a file's changes since the session first changed it, and the app's log, handed to the host.
export type { HostApi, MainEnd } from '../../../../src/shared/plugins/main-protocol';
export { git } from '../../../../src/main/git';
export { resolveRepo } from '../../../../src/main/sessions/repo';
export { readAppended, type TranscriptCursor } from '../../../../src/main/sessions/transcript';
export { fileOfCall } from '../../../../src/main/sessions/tool-calls';
export { logElsewhere } from '../../../../src/main/logs/log';
export { summaryRead, fileDiff, pathCheckout } from '../../../../src/main/diff/read';
export { baseCount, baseLayers, branchOf, candidates, keepBasesFrom, type KeptBasesSource } from '../../../../src/main/diff/bases';
export { sessionFileDiff } from '../../../../src/main/diff/session-file';
export { touchedFiles } from '../../../../src/main/sessions/touched';
