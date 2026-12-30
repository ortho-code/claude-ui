import { tie } from '@ortho-code/claude-ui-plugin-kit/internal';
import { log, logOnce } from './logs/log';
import { markedEnv } from './pty/leftovers';

/**
 * THE PLUGIN KIT'S HELPERS AS THE APP RUNS THEM, the code a plugin's main code bundles: their lines in the app's log, and git marked as the app's own.
 * Main imports them from here, but for the log, which this file imports, so none of them ever runs untied; the bases kept for each project are tied where they are served (`registerCheckoutsIpc`).
 */
tie({
  log: (level, area, message) => log(level, area, message),
  logOnce: (level, area, message) => logOnce(level, area, message),
  env: () => markedEnv(),
});

export { failure, FILE_TOOLS, fileOfCall, forgetCopiesBut, git, inTurn, isFile, isInterruptMarker, promptOf, readAppended, requestIds, resolveRepo, summaryRead, tempOf, tie, toolCalls, toolResults, writeFileAtomic, type TranscriptCursor } from '@ortho-code/claude-ui-plugin-kit/internal';
