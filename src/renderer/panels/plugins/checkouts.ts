import type { ChangesRead } from '../../../shared/checkouts/checkout-reads';
import type { DiffQuestion } from '../../../shared/diff/types';

/**
 * This window's followers of a checkout's changes, each followed in main under an id of its own (`src/main/checkouts/checkouts.ts`), where one set of reads serves every window and plugin.
 * Kept here as well, in the order they began, for the question the first still following a checkout follows.
 */
interface Follower {
  root: string;
  question: DiffQuestion;
  heard: (read: ChangesRead) => void;
}

const followers = new Map<number, Follower>();
let lastId = 0;
let listening = false;

/** Hear every read of `root`'s changes for `question`, whoever asked; what it returns stops it. */
export function followCheckout(root: string, question: DiffQuestion, heard: (read: ChangesRead) => void): () => void {
  if (!listening) {
    listening = true;
    window.claudeUi.onCheckoutRead((id, read) => followers.get(id)?.heard(read));
  }
  const id = ++lastId;
  followers.set(id, { root, question, heard });
  window.claudeUi.followCheckout(id, root, question);
  return () => {
    if (!followers.delete(id)) return;
    window.claudeUi.unfollowCheckout(id);
  };
}

/** Read `dir`'s changes for `question` now, joining a read of the same under way anywhere; the followers of its checkout hear it before it is answered. */
export function readCheckout(dir: string, question: DiffQuestion): Promise<ChangesRead> {
  return window.claudeUi.readCheckout(dir, question);
}

/** The question the first follower in this window still following the checkout at `root` follows, such as a list showing it; null while none does. */
export function followedQuestion(root: string): DiffQuestion | null {
  for (const follower of followers.values()) if (follower.root === root) return follower.question;
  return null;
}
