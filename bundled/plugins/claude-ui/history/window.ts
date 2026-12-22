import type { AppApi } from '@claude-ui/plugin-kit/app';
import { startedWith } from './window/app';
import { olderCopyMark } from './window/older-copy';
import { makeHistory } from './window/session-view';

/** The history's window code, loaded as the window starts, since the terminal area offers its bar, its keys and a cold tab's Show history only once a session view is registered. */
export function activate(app: AppApi): void {
  startedWith(app);
  app.sessionView.register((place) => makeHistory(app, place));
  app.marks.register(olderCopyMark(app));
}
