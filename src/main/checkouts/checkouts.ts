import type { ChangesRead, DiffQuestion } from '@claude-ui/plugin-kit';
import { ipcMain, type WebContents } from 'electron';
import { CheckoutReads } from '../../shared/checkouts/checkout-reads';
import { DIFF_QUESTIONS } from '../../shared/diff/questions';
import { keepBasesFrom } from '../diff/bases';
import { summaryRead } from '../diff/read';
import { workingTree } from '../panels/git-state';
import { keptBases } from '../sessions/diff-bases';

/**
 * A CHECKOUT'S CHANGES FOR EVERY WINDOW: one set of reads in main, so a checkout followed in the main window and in a plugin's windows of its own is watched once and read once for each question, whichever plugin asked.
 * A window's follower is followed here under the id the window gave it, so each is told as `CheckoutReads` tells a follower, and dropped with its window.
 */
const reads = new CheckoutReads(() => ({ diffSummary: summaryRead, workingTree }));

/** What each window follows, by the id it gave each follower, and how to stop each. */
const followed = new Map<WebContents, Map<number, () => void>>();

function followerOf(sender: WebContents, id: number, root: string, question: DiffQuestion): void {
  let own = followed.get(sender);
  if (!own) {
    const mine = new Map<number, () => void>();
    own = mine;
    followed.set(sender, mine);
    // A window that goes, or has loaded its page again, has no followers left: `did-navigate` is told only once a navigation of the page itself is done, so neither one the window refuses nor a frame inside it loading a page, as a link's page does, drops them.
    const drop = (): void => {
      sender.off('destroyed', drop);
      sender.off('did-navigate', drop);
      for (const stop of mine.values()) stop();
      mine.clear();
      followed.delete(sender);
    };
    sender.on('destroyed', drop);
    sender.on('did-navigate', drop);
  }
  own.get(id)?.();
  own.set(
    id,
    reads.follow(root, question, (read: ChangesRead) => {
      if (!sender.isDestroyed()) sender.send('checkouts:read', id, read);
    }),
  );
}

function unfollow(sender: WebContents, id: number): void {
  const own = followed.get(sender);
  own?.get(id)?.();
  own?.delete(id);
}

/** Read every followed checkout again, as after a base was kept, which changes what a read answers while no working tree changed. */
export function readCheckoutsAgain(): Promise<void> {
  return reads.readAgain();
}

function folder(value: unknown): string {
  if (typeof value !== 'string' || value === '') throw new Error('a checkout is asked for without a folder');
  return value;
}

function question(value: unknown): DiffQuestion {
  if (!DIFF_QUESTIONS.includes(value as DiffQuestion)) throw new Error(`${String(value)} is not a question of a checkout's changes`);
  return value as DiffQuestion;
}

export function registerCheckoutsIpc(): void {
  keepBasesFrom(keptBases);
  ipcMain.on('checkouts:follow', (event, id: number, root: unknown, asked: unknown) => followerOf(event.sender, id, folder(root), question(asked)));
  ipcMain.on('checkouts:unfollow', (event, id: number) => unfollow(event.sender, id));
  ipcMain.handle('checkouts:read', (_event, dir: unknown, asked: unknown) => reads.read(folder(dir), question(asked)));
}
