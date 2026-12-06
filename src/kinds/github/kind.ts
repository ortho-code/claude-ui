import type { LinkKind } from '../../shared/links/link';
import type { PrState, QueryFacts } from '../../shared/query/facts';
import { wordField, type Field } from '../../shared/query/field';
import { PR_ROLES, prKey, prOfReference, prReference } from '../../shared/sessions/prs';
import type { PrRef, PrRole, SessionSummary } from '../../shared/types';

/** The kind's id, which `has:pr`, a section's `hides` and the row's mark name. */
export const PR = 'pr';

/** What GitHub says of a PR, as `pr:`, `pr.state:` and the free words ask it; null or empty while it is not known. */
export interface GithubFacts {
  role(pr: PrRef): PrRole | null;
  states(pr: PrRef): ReadonlySet<PrState>;
  title(pr: PrRef): string | undefined;
  /** The ids of the reviews that ask for changes on an open PR, which tell a new request from one that stood already; null where GitHub did not say. */
  reviewsAsking(pr: PrRef): readonly string[] | null;
  /** The states GitHub's answer cannot tell whether a PR is in, such as commits since your review where it gave no commit. */
  untold(pr: PrRef): ReadonlySet<PrState>;
}

const UNKNOWN: GithubFacts = { role: () => null, states: () => new Set(), title: () => undefined, reviewsAsking: () => null, untold: () => new Set() };

/** GitHub's facts as the process answering the query gives them (`githubReading.facts` in the window), or none known. */
export const githubFacts = (facts: QueryFacts): GithubFacts => (facts.kindFacts(PR) as GithubFacts | undefined) ?? UNKNOWN;

/** The PRs a session links, as its links of this kind say them (`QueryFacts.links`), so a query narrowed to one link (`onlyLink`) reads that PR alone. */
const prsOf = (session: SessionSummary, facts: QueryFacts): PrRef[] => facts.links(session).flatMap((link) => (link.kind === PR ? [prOfReference(link.key)] : []));

const REFERENCE = /^[\w.-]+\/[\w.-]+#\d+$/;
const NUMBER = /^\d+$/;

const ROLE_WORDS: Readonly<Record<(typeof PR_ROLES)[number], string>> = {
  own: 'a PR you wrote',
  reviewing: 'a PR you review or are asked to',
  other: 'a PR someone else wrote, not yours to review',
};

/** `pr:`, a session that links a PR: by your role on it, its number, or `owner/repo#n` without regard to the repository's capitals. */
const pr: Field = {
  name: 'pr',
  words: 'links a PR: by your role on it, its number, or owner/repo#number',
  kind: 'word',
  values: PR_ROLES.map((role) => ({ value: role, words: ROLE_WORDS[role] })),
  accepts: (value) => NUMBER.test(value) || REFERENCE.test(value),
  holds(session, value, _comparison, facts) {
    const wanted = value.toLowerCase();
    const prs = prsOf(session, facts);
    if (NUMBER.test(value)) return prs.some((each) => each.number === Number(value));
    if (REFERENCE.test(value)) return prs.some((each) => prKey(each) === prKey(prOfReference(value)));
    return prs.some((each) => githubFacts(facts).role(each) === wanted);
  },
  // Your role on a PR is what GitHub says of it; its number and its repository are the session's own.
  readsStateOf: (value) => ((PR_ROLES as readonly string[]).includes(value.toLowerCase()) ? [PR] : []),
};

const STATE_WORDS: Readonly<Record<PrState, string>> = {
  open: 'open',
  draft: 'open as a draft',
  merged: 'merged',
  closed: 'closed without merging',
  'changes-requested': 'a reviewer asks for changes',
  approved: 'approved, by as many as its repository needs',
  'checks-failed': 'its checks failed',
  'checks-running': 'its checks still run',
  conflict: 'it conflicts with its base',
  'new-commits': 'you reviewed it, and it has commits since',
  'review-asked': 'your review is asked',
};

/** The PRs a session links that are in `state`. */
const inState = (session: SessionSummary, facts: QueryFacts, state: PrState): PrRef[] => prsOf(session, facts).filter((each) => githubFacts(facts).states(each).has(state));

/** The reviews asking for changes on the session's PRs that are asked for changes, each a token of a new request; null where GitHub did not say for one of them. */
function reviewsAsking(session: SessionSummary, facts: QueryFacts): readonly string[] | null {
  const each = inState(session, facts, 'changes-requested').map((pr) => githubFacts(facts).reviewsAsking(pr));
  return each.some((ids) => ids === null) ? null : each.flatMap((ids) => ids ?? []);
}

/** `pr.state:`, a session that links a PR in that state, as GitHub says it; changes requested with the reviews that ask for them as its tokens. */
const prState: Field = wordField(
  'pr.state',
  'links a PR in that state',
  Object.fromEntries(
    (Object.keys(STATE_WORDS) as PrState[]).map((state) => [
      state,
      {
        words: STATE_WORDS[state],
        holds: (session, facts) => inState(session, facts, state).length > 0,
        readsStateOf: () => [PR],
        knows: (session, facts) => prsOf(session, facts).every((each) => !githubFacts(facts).untold(each).has(state)),
        ...(state === 'changes-requested' ? { tokens: reviewsAsking } : {}),
      },
    ]),
  ),
);

/** The PRs a session links, from Claude Code's records and the app's own links, and what GitHub says of each: bundled, as one forge's answer. */
export const github: LinkKind = {
  id: PR,
  has: { words: 'links a PR' },
  settles: 'links a PR, and every PR it links is merged or closed',
  roles: PR_ROLES,
  fields: [pr, prState],
  words: (session, facts) => session.prs.flatMap((each) => [prReference(each), githubFacts(facts).title(each) ?? '']),
};
