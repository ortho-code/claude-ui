import { prKey } from '../../../../shared/sessions/prs';
import type { PrsFound, PrStatusRead, PrToFind } from '../../../../shared/types';
import { findKey, linkedPrs, nextAsk, NO_PR_STATUS, stillToFind, withNames } from '../../../status/pr-status';
import { store, type View } from '../../../state/app';
import { forgetGithubSeen, readMarksSeen, settleGithubAnswer } from '../../../state/link-marking';
import { RunGate } from '../../run';

/**
 * Asking main what GitHub says of every PR the sessions link (src/main/sessions/pr-status.ts), into the store's `prStatus`.
 * Timed by the gate a panel's runs go through (`RunGate`): an ask whenever the PRs the listing links change, the first listing's included, then each at the delay the answer before it calls for (`nextAsk`).
 * The window regaining focus asks at once, unless the last answer is under a minute old.
 * Each answer, once what was last seen is read, first takes off the sessions' reasons GitHub took back, so that a reason is settled only by an answer that is also kept as what was last seen, and then marks the sessions whose PRs changed in a way that needs you, against what was last seen of them (`settleAnswer`, `prAnswerMarks`).
 * What each PR is called comes into the store's `prNames` from what was last seen, as soon as that is read, and then from each answer.
 * Each ask first looks for the PRs sessions created, those their reviews or comments named only by an id, and those their comments posted by number may be, every five minutes until each is found or said to be no PR, or 30 days have passed (`findWaiting`).
 * An ask overtaken by a later one before main answered is dropped, so an older answer never lands over a newer one.
 * Only while the setting allows it (`Settings.prStatus`), which is not known before the settings are read: until then, and while it is off, an ask asks nothing and leaves no status, so a launch with it off never runs `gh`; turning it on asks at once.
 */

/** How old the last answer may be before the window regaining focus asks again. */
const FOCUS_AFTER_MS = 60_000;

/** When main last answered, in epoch ms; 0 before it has. */
let answeredAt = 0;

/** Whether the setting lets the window ask; null until the settings are read. */
let allowed: boolean | null = null;

/** How often a PR to find is looked for while it has not been found. */
const FIND_EVERY_MS = 5 * 60_000;

/** The PRs to find that are settled, by `findKey`: found, or said by GitHub to be no PR, so each is looked for until it is; kept for the life of the window, since a found one is a link from then on and an issue rarely becomes a PR. */
const settledPrs = new Set<string>();

/** The PRs to find still looked for now (`stillToFind`). */
const waitingPrs = (): PrToFind[] => stillToFind(store.get().sessions, settledPrs, Date.now());

/** The PRs to ask about and the ones to look for, as one key in an order of its own, so the gate asks again only when either set changes, not when the listing reorders the sessions naming them. */
const linkedKey = (): string => [...linkedPrs(store.get().sessions).map(prKey), ...waitingPrs().map(findKey)].sort().join('\n');

const gate = new RunGate(linkedKey, (number) => void ask(number));

async function ask(number: number): Promise<void> {
  const stillLooking = allowed === true && (await findWaiting(waitingPrs()));
  // A PR found is linked by reading the listing again, which starts an ask of its own.
  if (!gate.isLatest(number)) return;
  const lookAgain = stillLooking ? FIND_EVERY_MS : 'off';
  const prs = allowed === true ? linkedPrs(store.get().sessions) : [];
  if (prs.length === 0) {
    store.set({ prStatus: NO_PR_STATUS });
    gate.ended(number, lookAgain);
    return;
  }
  // Read before main is asked, so what an answer changed is settled without a wait in which another answer could land; a read that failed settles nothing this time.
  const known = await readSeen().then(
    () => true,
    () => false,
  );
  let read: PrStatusRead;
  try {
    read = await window.claudeUi.prStatuses(prs);
  } catch (error) {
    read = { statuses: store.get().prStatus.statuses, problem: error instanceof Error ? error.message : String(error) };
  }
  if (!gate.isLatest(number)) return;
  answeredAt = Date.now();
  store.set({ prStatus: read, prNames: withNames(store.get().prNames, read.statuses) });
  gate.ended(number, sooner(nextAsk(prs, read), lookAgain));
  if (known) settleGithubAnswer(prs, read);
}

/** The sooner of two delays, `off` being never. */
function sooner(a: number | 'off', b: number | 'off'): number | 'off' {
  if (a === 'off') return b;
  return b === 'off' ? a : Math.min(a, b);
}

/**
 * Ask main to find the PRs sessions created, posted on by an id, or posted a comment on by number (src/main/sessions/pr-find.ts), which it links to their sessions as the app's own links; the listing is read again once any is found, so the session shows it and its status is asked from then on.
 * Whether any of `toFind` is still not settled, so the asking goes on; a failed ask settles nothing, and so leaves them all to look for.
 */
async function findWaiting(toFind: readonly PrToFind[]): Promise<boolean> {
  if (toFind.length === 0) return false;
  let result: PrsFound;
  try {
    result = await window.claudeUi.findPrs([...toFind]);
  } catch {
    return true;
  }
  for (const asked of [...result.found.map((each) => each.asked), ...result.notPrs]) settledPrs.add(findKey(asked));
  if (result.found.length > 0) {
    const readAt = store.stamp();
    store.set({ sessions: await window.claudeUi.listSessions() }, { readAt });
  }
  return toFind.length > result.found.length + result.notPrs.length;
}

/** Whether the names in what was last seen are in the store yet: they are put there once, as that is first read. */
let namesRead = false;

/** What was last seen read (`readMarksSeen`), its PRs' names put in the store the first time, under those of an answer that came first, which are newer. */
async function readSeen(): Promise<void> {
  const stored = await readMarksSeen();
  if (namesRead) return;
  namesRead = true;
  if (stored !== null) store.set({ prNames: withNames(withNames(new Map(), stored), store.get().prStatus.statuses) });
}

/**
 * The settings as they now stand (the store's, which a file edit and a save in Settings both set): an ask at once when the setting changes, which asks nothing once it is off and so also stops the timer.
 * Off, what was seen is emptied, so turning it on again starts from the PRs as they are then and marks only what changes after (decided 2026-10-29); a launch with it off finds it so and writes nothing more once it is empty.
 */
function followSetting({ settings }: View<'settings'>): void {
  if (settings === null || settings.prStatus.value === allowed) return;
  allowed = settings.prStatus.value;
  if (!allowed) void forgetSeen();
  gate.refresh();
}

/** Empty what was seen of the PRs, here and in main (`forgetGithubSeen`), and their names; one that fails to read empties it all the same, and nothing read after can put the old copy back. */
async function forgetSeen(): Promise<void> {
  namesRead = true;
  store.set({ prNames: new Map() });
  await forgetGithubSeen(PR_KIND);
}

/** The id of GitHub's kind of link, whose types' record is forgotten with what GitHub said. */
const PR_KIND = 'pr';

/** Start asking: now, for the listing as it is, and again as the listing, the setting and the window's focus call for. */
export function watchPrStatus(): void {
  gate.setVisible(true);
  store.watch(['sessions'], () => gate.contextChanged());
  store.watch(['settings'], followSetting);  window.addEventListener('focus', () => {
    if (Date.now() - answeredAt >= FOCUS_AFTER_MS) gate.refresh();
  });
}
