import type { AppApi } from '@ortho-code/claude-ui-plugin-kit/app';
import { startedWith } from './window/app';
import { olderCopyMark } from './window/older-copy';
import { makeHistory } from './window/transcript-reader';

/** The history's window code, loaded as the window starts, since the terminal area offers its bar, its keys and a cold tab's Show history only once a transcript reader is registered. */
export function activate(app: AppApi): void {
  startedWith(app);
  app.transcriptReader.register((place) => makeHistory(app, place));
  app.marks.register(olderCopyMark(app));
}
