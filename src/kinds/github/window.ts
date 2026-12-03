import type { Link } from '../../shared/links/link';
import type { PrState } from '../../shared/query/facts';
import { prKey, prName, spansRepositories } from '../../shared/sessions/prs';
import type { SessionPr } from '../../shared/types';
import type { LinkReading, ReadingView } from '../../renderer/links/reading';
import { approvalsIn, prRoleOf, prStatesOf } from '../../renderer/status/pr-status';
import { PR, type GithubFacts } from './kind';

const made = new WeakMap<ReadingView['prStatus'], { settings: ReadingView['settings']; prNames: ReadingView['prNames']; facts: GithubFacts }>();

/** GitHub's facts from the store, made again only when GitHub's answer, the PRs' names or the settings are written anew, so each PR's states are worked out once however many sessions and queries ask in between. */
function factsOf(view: ReadingView): GithubFacts {
  const last = made.get(view.prStatus);
  if (last?.settings === view.settings && last.prNames === view.prNames) return last.facts;
  const facts = madeFacts(view);
  made.set(view.prStatus, { settings: view.settings, prNames: view.prNames, facts });
  return facts;
}

function madeFacts(view: ReadingView): GithubFacts {
  const approvals = approvalsIn(view.settings);
  const states = new Map<string, Set<PrState>>();
  return {
    role: (pr) => prRoleOf(pr, view.prStatus),
    states: (pr) => {
      const key = prKey(pr);
      const known = states.get(key) ?? prStatesOf(pr, view.prStatus, approvals);
      states.set(key, known);
      return known;
    },
    title: (pr) => view.prNames.get(prKey(pr))?.title,
  };
}

/** A session's PRs as links, by what `facts` say of them. */
export function prLinks(session: { prs: readonly SessionPr[] }, facts: GithubFacts): Link[] {
  const withRepository = spansRepositories(session.prs);
  return session.prs.map((pr) => linkOf(pr, withRepository, facts));
}

/** A PR as a link: settled once GitHub says it is merged or closed, and not known until GitHub has answered for it. */
function linkOf(pr: SessionPr, withRepository: boolean, facts: GithubFacts): Link {
  const states = facts.states(pr);
  return {
    kind: PR,
    key: prKey(pr),
    label: prName(pr, facts.title(pr), withRepository),
    opens: { url: pr.url },
    role: facts.role(pr),
    state: states.size === 0 ? null : { settled: states.has('merged') || states.has('closed') },
  };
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

/** The PRs a session links, as the window reads them from what GitHub last said. */
export const githubReading: LinkReading = {
  kind: PR,
  read: (session, view) => prLinks(session, factsOf(view)),
  facts: factsOf,
  cannotAnswer: prStatusNote,
};
