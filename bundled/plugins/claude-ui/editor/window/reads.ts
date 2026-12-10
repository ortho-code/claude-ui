import type { PageFrame } from '@claude-ui/plugin-kit/app';
import type { EditorMainCalls } from '../calls';
import { app } from './app';

/** A session's transcript, by its id, as a file sent to an Editor window carried it, for a window that knows no sessions of its own. */
const transcripts = new Map<string, string>();

/** Keep `transcript` as session `session`'s, from a file sent here. */
export function rememberTranscript(session: string, transcript: string): void {
  if (transcript) transcripts.set(session, transcript);
}

/** Session `session`'s transcript: as the app knows the session, else as a file sent here carried it; empty for one claude has not written yet. */
export const transcriptOf = (session: string): string => app().sessions.byId(session)?.transcript || (transcripts.get(session) ?? '');

/** Call `method` of the Editor's main code. */
const call = <K extends keyof EditorMainCalls>(method: K, ...args: Parameters<EditorMainCalls[K]>): ReturnType<EditorMainCalls[K]> => app().main.call(method, ...args) as ReturnType<EditorMainCalls[K]>;

/**
 * The Editor's reads of git and a working tree and of a session's files, by its main code, and of a link's page, by the app, all made here, in this window and in an Editor window of its own alike; its picks it asks of its main code apart.
 * A session's are asked by its id and answered from its transcript.
 */
export const reads = {
  diffFile: (...args: Parameters<EditorMainCalls['diffFile']>) => call('diffFile', ...args),
  sessionFileDiff: (session: string, file: string, context: number, ignoreWs: boolean) => call('sessionFileDiff', transcriptOf(session), file, context, ignoreWs),
  pathCheckout: (file: string) => call('pathCheckout', file),
  pageFrame: (session: string, url: string): Promise<PageFrame> => app().pages.frame(session, url),
  diffSummary: (...args: Parameters<EditorMainCalls['diffSummary']>) => call('diffSummary', ...args),
  workingTree: (dir: string) => call('workingTree', dir),
};
