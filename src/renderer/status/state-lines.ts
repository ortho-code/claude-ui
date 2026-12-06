import { prName, prOfReference, SHORT_TITLE, spansRepositories } from '../../shared/sessions/prs';
import { isLinkReason, PR_TYPES } from '../../shared/status/needs-you';
import { linkIdOf } from '../../shared/status/session-marks';
import type { ClosedHow, NeedsYou, PrNeedsYouType, SetAside } from '../../shared/types';
import { momentInLanguage } from '../ui/locale';
import { isNeeds, mutedGivesWay, needsShown, rankedReasons, rankOf, shownState, showsRead, type Strength } from './shown';

/**
 * What each status is CALLED.
 * States, phrased as states: a dot answers "what is this session doing", not "what just happened to it".
 * `closed` is "Not running" rather than "Stopped" for that reason — it arrives from SessionEnd, which fires whether you stopped the session, claude finished, or the tab closed, so naming the event would be wrong in two of those three cases.
 */
const STATUS_LABEL: Record<string, string> = {
  busy: 'Working',
  ready: 'At its prompt',
  // The turn has ended and claude's prompt is open, but work it started still runs.
  background: 'Working in the background',
  waiting: 'Waiting for you',
  closed: 'Not running',
  // Not a status a hook reports: what the dot of a session whose claude was asked to leave and has not shows in place of its last one (`dotStatus`).
  stopping: 'Stopping — waiting for claude to leave',
};

/** How the app closed, as the line of a session that was running then says it. */
const WAS_RUNNING: Record<ClosedHow, string> = {
  quit: 'Was running when the app quit',
  ended: 'Was running when the app ended without quitting',
  unknown: 'Was running when the app last closed',
};

/** What a list of every state says before a reason, where no heading above it says the session needs you. */
const NEEDS_YOU = 'Needs you — ';

/** A line's words inside a sentence: its first letter small, unless its first word is written in capitals, as "PR" is. */
const inSentence = (text: string): string => (/^[A-Z][a-z]/.test(text) ? `${text.charAt(0).toLowerCase()}${text.slice(1)}` : text);

/** A PR's title by its reference (`prReference`), undefined while it is not known. */
export type PrTitles = (reference: string) => string | undefined;

/** One line of what a session's dot can show: what it says, and the state it says it of, a status or a reason (`NeedsShown`, a PR's line by its strongest), for the dot drawn beside it. */
export interface StateLine {
  text: string;
  state: string;
}

/**
 * A session's reasons as they are listed, each where the strength order puts its category, and within one newest first (decided 2026-11-06, in place of a rank of their own); in the words every surface gives them, which a list of every state leads with "Needs you — " (`stateLines`).
 * A PR is named by its number and its title, cut to `SHORT_TITLE` (`prName`), "PR #35777 · Scheduler tick per host — merged", and with its repository, "PR acme/app#35777 · … — merged", only where the reasons name PRs in more than one; the changes one answer found, a reason each at the same moment, are named together on one line, in the same order, "PR #7 · … — checks failed, approved", and the line goes where its first does.
 * `titles` gives a PR's title by its reference, undefined while it is not known, when the line names its number alone, "PR #35777 merged".
 */
export function needsYouLines(reasons: readonly NeedsYou[], strength: Strength, titles: PrTitles): StateLine[] {
  const prs = reasons.filter(isLinkReason).map((reason) => prOfReference(reason.link.key));
  const withRepository = spansRepositories(prs);
  const answers = new Map<string, { pr: string; types: PrNeedsYouType[] }>();
  const lines: { key: string; reason: NeedsYou }[] = [];
  for (const reason of rankedReasons(reasons, strength)) {
    if (!isLinkReason(reason)) {
      lines.push({ key: '', reason });
      continue;
    }
    const key = `${linkIdOf(reason.link)}\n${reason.at}`;
    const answer = answers.get(key);
    if (answer) answer.types.push(reason.type);
    else {
      answers.set(key, { pr: reason.link.key, types: [reason.type] });
      lines.push({ key, reason });
    }
  }
  return lines.map(({ key, reason }) => {
    const state = needsShown(reason.type);
    const answer = answers.get(key);
    if (answer) {
      const title = titles(answer.pr);
      // A dash only after a title, to set its words apart from what changed.
      return { text: `PR ${prName(prOfReference(answer.pr), title, withRepository, SHORT_TITLE)}${title ? ' —' : ''} ${answer.types.map((type) => PR_TYPES[type]).join(', ')}`, state };
    }
    if (reason.type === 'app.was-running') return { text: WAS_RUNNING[reason.how], state };
    if (reason.type === 'app.reminder') return { text: `Reminder for ${momentInLanguage(reason.at)}`, state };
    return { text: reason.type, state };
  });
}

/** What a session's dot can show, all of it: what its tab says, its status as its hooks last reported it, what still runs behind its turn, and its needs-you reasons, with whether it is read. */
export interface DotStates {
  /** What its tab says in its dot (`tabDot`), such as stopping, which leads, since it describes a claude that has gone or is going. */
  tab: string | undefined;
  status: string | undefined;
  background: readonly string[];
  reasons: readonly NeedsYou[];
  /** Marked read. */
  acked: boolean;
  /** Its reasons muted by its set-aside mark (`mutedBySetAside`), which read as read. */
  muted: boolean;
}

/**
 * Every state a session is in, a line each, in its dot's tooltip and its menu's header alike: what its tab says, then its status and its reasons in the strength order, or the status first where muted reasons give way to it (`mutedGivesWay`), the first being what the dot shows where the tab says nothing (decided 2026-11-06, where the tooltip had said what the dot showed alone).
 * The read mark marks what the dot shows read, all its reasons where it shows one, and a muted reason is read wherever it is.
 * A status the order does not know goes after the rest and says itself, so a state nobody named still reads (`statusLabel`).
 * Each reason is led with "Needs you — " unless `reasonsLed` is false, for a surface whose heading already says it.
 */
export function stateLines(states: DotStates, strength: Strength, titles: PrTitles, reasonsLed = true): (StateLine & { read: boolean })[] {
  const shown = states.tab ?? shownState(states.status, states.reasons, strength, states.muted);
  const reasons = needsYouLines(states.reasons, strength, titles).map((line) => (reasonsLed ? { ...line, text: `${NEEDS_YOU}${inSentence(line.text)}` } : line));
  const status = states.status === undefined ? [] : [{ text: statusLabel(states.status, states.background), state: states.status }];
  const ranked = mutedGivesWay(states.status, states.muted) ? [...status, ...reasons] : [...status, ...reasons].sort((a, b) => rankOf(a.state, strength) - rankOf(b.state, strength));
  const lines = [...(states.tab === undefined ? [] : [{ text: statusLabel(states.tab, []), state: states.tab }]), ...ranked];
  return lines.map((line) => {
    const isShown = line.state === shown || (isNeeds(line.state) && isNeeds(shown));
    const read = (isShown && showsRead(line.state, states.acked)) || (isNeeds(line.state) && states.muted);
    return read ? { ...line, text: `${line.text} (read)`, read } : { ...line, read };
  });
}

/** Until when a set-aside mark holds, in the words that follow "Set aside": ", whenever", or " until Tue 3 Nov, 09:00" for one with a day. */
export function setAsideUntil(due: number | null): string {
  return due === null ? ', whenever' : ` until ${momentInLanguage(due)}`;
}

/** What a session's set-aside mark says, on its tooltip and in its menu's header: "Set aside, whenever", or "Set aside until Tue 3 Nov, 09:00" for one with a day. */
export function setAsideLabel(setAside: SetAside): string {
  return `Set aside${setAsideUntil(setAside.due)}`;
}

/**
 * A status as a line of a dot's tooltip.
 * Here rather than beside the dot it decorates, because the wording is the thing worth pinning — an unknown status used to render its own internal value at the user.
 *
 * It still falls back to the raw value, deliberately: a state this table has not been taught reads oddly rather than vanishing, which is the signal to name it.
 * That only works while everything reaching here is MEANT to be a state — the identity marker `start` is not, and is filtered out where it is read rather than hidden here.
 *
 * `background` also says what still runs, from the type claude gives each piece of work (`background`), counted per type: "2 shells, 1 subagent".
 */
export function statusLabel(status: string, background: readonly string[] = []): string {
  if (status === 'background' && background.length > 0) return `${STATUS_LABEL.background}: ${countedTypes(background)}`;
  return STATUS_LABEL[status] ?? status;
}

/** "2 shells, 1 subagent": each type once, in the order it first appears, with how many there are. */
function countedTypes(types: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const type of types) counts.set(type, (counts.get(type) ?? 0) + 1);
  return [...counts].map(([type, n]) => `${n} ${type}${n === 1 ? '' : 's'}`).join(', ');
}
