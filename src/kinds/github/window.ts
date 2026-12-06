import type { Link } from '../../shared/links/link';
import type { PrState } from '../../shared/query/facts';
import { prKey, prName, prOfReference, spansRepositories, type Approvals } from '../../shared/sessions/prs';
import type { PrNames, PrStatusRead, SessionPr } from '../../shared/types';
import type { LinkReading, ReadingView } from '../../renderer/links/reading';
import { approvalsIn, prDetails, prMark, prRoleOf, prRulesIn, prStatesOf, prUntoldStatesOf, reviewsAskingOf, verdictOf } from '../../renderer/status/pr-status';
import { inkClasses } from '../../renderer/links/standing';
import { momentInLanguage } from '../../renderer/ui/locale';
import { PR_ICON } from '../../renderer/ui/svg';
import { PR, type GithubFacts } from './kind';

const made = new WeakMap<ReadingView['prStatus'], { settings: ReadingView['settings']; prNames: ReadingView['prNames']; facts: GithubFacts }>();

/** GitHub's facts from the store, made again only when GitHub's answer, the PRs' names or the settings are written anew, so each PR's states are worked out once however many sessions and queries ask in between. */
function factsOf(view: ReadingView): GithubFacts {
  const last = made.get(view.prStatus);
  if (last?.settings === view.settings && last.prNames === view.prNames) return last.facts;
  const facts = githubFactsOf(view.prStatus, approvalsIn(view.settings), view.prNames);
  made.set(view.prStatus, { settings: view.settings, prNames: view.prNames, facts });
  return facts;
}

/** GitHub's facts from an answer `read`, with the approvals each repository needs and what each PR is called. */
function githubFactsOf(read: PrStatusRead, approvals: Approvals, names: ReadonlyMap<string, PrNames>): GithubFacts {
  const states = new Map<string, Set<PrState>>();
  return {
    role: (pr) => prRoleOf(pr, read),
    states: (pr) => {
      const key = prKey(pr);
      const known = states.get(key) ?? prStatesOf(pr, read, approvals);
      states.set(key, known);
      return known;
    },
    title: (pr) => names.get(prKey(pr))?.title,
    reviewsAsking: (pr) => reviewsAskingOf(pr, read),
    untold: (pr) => prUntoldStatesOf(pr, read, approvals),
  };
}

/**
 * A session's PRs as links, oldest first, by what `facts` say of them: each named by its number and title, with its repository where the session's PRs span two, and, given `detailsOf`, what GitHub last said of it under its name, led by its repository where they are all in one.
 */
export function prLinks(session: { prs: readonly SessionPr[] }, facts: GithubFacts, detailsOf?: (pr: SessionPr) => readonly string[]): Link[] {
  const withRepository = spansRepositories(session.prs);
  return session.prs.map((pr) => {
    const states = facts.states(pr);
    return {
      kind: PR,
      key: prKey(pr),
      label: prName(pr, facts.title(pr), withRepository),
      details: detailsOf === undefined ? [] : [...(withRepository ? [] : [pr.repository]), ...detailsOf(pr)],
      muted: false,
      opens: { url: pr.url },
      role: facts.role(pr),
      // Settled once GitHub says it is merged or closed, and not known until GitHub has answered for it.
      state: states.size === 0 ? null : { settled: states.has('merged') || states.has('closed') },
    };
  });
}

/**
 * Why a section reading what GitHub says of a PR cannot say which sessions it holds, null while it can, or while no session it looks at links a PR: PR status off in Settings, GitHub's ask failed, or its first answer not in yet.
 * Said on the section rather than leaving it empty as if nothing held (docs/principles.md, Failures show).
 */
export function prStatusNote(offered: readonly { prs: readonly SessionPr[] }[], view: ReadingView): string | null {
  if (!offered.some((session) => session.prs.length > 0)) return null;
  // PR status is on until the settings are read, as it is by default; nothing has been asked by then, so the note says it is asking.
  if (!(view.settings?.prStatus.value ?? true)) return "PR status is off in Settings, so what GitHub says of these sessions' PRs is not known.";
  if (view.prStatus.problem !== null) return `GitHub could not be asked: ${view.prStatus.problem}`;
  if (Object.keys(view.prStatus.statuses).length === 0) return 'Asking GitHub…';
  return null;
}

/** The PRs a session links, as the window reads them from what GitHub last said, and draws them: a mark in the colour whatever most needs a person among them takes, each PR with a dot in its own. */
export const githubReading: LinkReading = {
  kind: PR,
  read: (session, view, drawn = false) => {
    if (!drawn) return prLinks(session, factsOf(view));
    const rules = prRulesIn(view);
    return prLinks(session, factsOf(view), (pr) => prDetails(pr, view.prStatus, rules, momentInLanguage));
  },
  facts: factsOf,
  cannotAnswer: prStatusNote,
  drawing: {
    className: 'pr-badge link-ink',
    icon: PR_ICON,
    one: 'PR',
    many: 'PRs',
    // A record says the PR is linked to the session, not who opened it.
    how: 'linked to this session',
    menu: 'PRs',
    pill: { words: 'PR', tooltip: 'Show only sessions with a PR' },
    inTooltip: true,
    rollUp: (session, view) => {
      const mark = prMark(session.prs, view.prStatus, prRulesIn(view));
      return { classes: inkClasses(mark), says: mark.says };
    },
    // Each PR led by a dot in its ink, with what GitHub last said on the line under it, since the name and the words together outrun a menu's width; a PR with no status has the hollow dot of one thing with nothing to report (base.css's `.nudge.single`), and no words.
    dot: (link, view) => {
      // The key is the PR's reference in lower case, which GitHub's answer and the approvals are read by too.
      const verdict = verdictOf(prOfReference(link.key), view.prStatus, prRulesIn(view));
      return verdict.words === null ? 'nudge single' : ['nudge', 'link-dot', 'link-ink', ...inkClasses(verdict)].join(' ');
    },
  },
};
