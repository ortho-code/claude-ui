import type { ClaudeUiApi } from '../../../../shared/types';

/** What the Editor reads of git, of a working tree, of a session's files and of a link's page, in this window and in an Editor window of its own alike. */
export type EditorReads = Pick<ClaudeUiApi, 'diffFile' | 'sessionFileDiff' | 'pathCheckout' | 'pageFrame' | 'diffSummary' | 'panelTree'>;

/** The Editor's reads of a file's diff, a session's file, a path's checkout, a link's page, a checkout's changed files and its working tree, all made here, so what answers them changes in this one place. */
export const reads: EditorReads = {
  diffFile: (...args) => window.claudeUi.diffFile(...args),
  sessionFileDiff: (...args) => window.claudeUi.sessionFileDiff(...args),
  pathCheckout: (...args) => window.claudeUi.pathCheckout(...args),
  pageFrame: (...args) => window.claudeUi.pageFrame(...args),
  diffSummary: (...args) => window.claudeUi.diffSummary(...args),
  panelTree: (...args) => window.claudeUi.panelTree(...args),
};
