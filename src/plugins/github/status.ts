/**
 * What GitHub says of a PR, read from the node a GraphQL request answers with.
 */

/** Your role on a PR: yours, one you review or are asked to, or someone else's. */
export type Role = 'own' | 'reviewing' | 'other';

/** Who wrote a PR: their login, and the name they set where they set one. */
interface Author {
  login: string;
  name: string | null;
}

/** What every PR's status says, open or not. */
interface Common {
  role: Role | null;
  title?: string;
  author?: Author;
  /** When it was opened, ISO. */
  openedAt?: string;
  /** When it was merged or closed, ISO. */
  settledAt?: string;
}

/** An open PR's status; a part GitHub did not say is null. */
export interface OpenStatus extends Common {
  state: 'open';
  draft: boolean;
  review: 'approved' | 'changes-requested' | 'review-required' | null;
  checks: 'passed' | 'failed' | 'running' | null;
  conflict: boolean | null;
  /** How many reviewers with write access approved it as their latest review. */
  approvals: number | null;
  /** Whether your submitted review is on a commit other than its head. */
  newCommits: boolean | null;
  /** Whether your review is asked. */
  reviewAsked: boolean | null;
  /** The ids of the reviews asking for changes, which tell a new request from one that stood already. */
  changesRequested: string[] | null;
}

export type Status = OpenStatus | (Common & { state: 'merged' | 'closed' });

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** A PR's state as GitHub gave it, null for none. */
export function stateOf(node: unknown): Status['state'] | null {
  const state = isObject(node) ? node.state : null;
  return state === 'OPEN' ? 'open' : state === 'MERGED' ? 'merged' : state === 'CLOSED' ? 'closed' : null;
}

/** GitHub's words for each part of an open PR's status, and these; a word not here is read as null. */
const REVIEWS = { APPROVED: 'approved', CHANGES_REQUESTED: 'changes-requested', REVIEW_REQUIRED: 'review-required' } as const;
const CHECKS = { SUCCESS: 'passed', FAILURE: 'failed', ERROR: 'failed', PENDING: 'running', EXPECTED: 'running' } as const;
const CONFLICTS = { CONFLICTING: true, MERGEABLE: false } as const;

/** The value `table` gives `key`, null where it gives none. */
function pick<T>(table: Record<string, T>, key: unknown): T | null {
  return typeof key === 'string' && Object.hasOwn(table, key) ? (table[key] ?? null) : null;
}

/** Your latest review GitHub gives, null for none; a pending one is not submitted, so it is none. */
function submittedReview(node: Record<string, unknown>): Record<string, unknown> | null {
  const review = node.viewerLatestReview;
  return isObject(review) && review.state !== 'PENDING' ? review : null;
}

/** Your role from whether you wrote it, reviewed it, and are asked to: yours, else one you review or are asked to, else someone else's. */
const roleOf = (authored: boolean, reviewed: boolean, asked: boolean): Role => (authored ? 'own' : reviewed || asked ? 'reviewing' : 'other');

/** Your role on a PR from GitHub's node; null where it does not say whether you wrote it. */
function roleFrom(node: Record<string, unknown>): Role | null {
  if (typeof node.viewerDidAuthor !== 'boolean') return null;
  return roleOf(node.viewerDidAuthor, submittedReview(node) !== null, isObject(node.viewerLatestReviewRequest));
}

/** The latest reviews of reviewers with write access, each with its id and state; null where GitHub gave none. */
function opinionatedReviews(node: Record<string, unknown>): { id: string; state: unknown }[] | null {
  const reviews = isObject(node.latestOpinionatedReviews) ? node.latestOpinionatedReviews.nodes : null;
  if (!Array.isArray(reviews)) return null;
  return reviews.filter((review): review is { id: string; state: unknown } => isObject(review) && typeof review.id === 'string');
}

/** Whether your submitted review is on a commit other than the head: false without a review, null where either commit is not given. */
function newCommitsOf(node: Record<string, unknown>): boolean | null {
  const review = submittedReview(node);
  if (review === null) return 'viewerLatestReview' in node ? false : null;
  const reviewed = isObject(review.commit) ? review.commit.oid : null;
  return typeof reviewed === 'string' && typeof node.headRefOid === 'string' ? reviewed !== node.headRefOid : null;
}

/** A PR's title, author and dates from GitHub's node, each left out where GitHub gave none; an author that is not a person has no name. */
function commonFrom(node: Record<string, unknown>, state: Status['state']): Omit<Common, 'role'> {
  const common: Omit<Common, 'role'> = {};
  if (typeof node.title === 'string') common.title = node.title;
  const author = node.author;
  if (isObject(author) && typeof author.login === 'string') common.author = { login: author.login, name: typeof author.name === 'string' && author.name !== '' ? author.name : null };
  if (typeof node.createdAt === 'string') common.openedAt = node.createdAt;
  const settled = state === 'merged' ? node.mergedAt : state === 'closed' ? node.closedAt : null;
  if (typeof settled === 'string') common.settledAt = settled;
  return common;
}

/** A PR's status from GitHub's node asked every field; a PR that has merged or closed since it was last asked carries its state, your role, its names and its dates alone. */
export function statusOf(node: unknown): Status | null {
  const state = stateOf(node);
  if (state === null || !isObject(node)) return null;
  const common = { ...commonFrom(node, state), role: roleFrom(node) };
  if (state !== 'open') return { ...common, state };
  const last: unknown = isObject(node.commits) && Array.isArray(node.commits.nodes) ? node.commits.nodes[0] : null;
  const rollup = isObject(last) && isObject(last.commit) && isObject(last.commit.statusCheckRollup) ? last.commit.statusCheckRollup : null;
  const reviews = opinionatedReviews(node);
  return {
    ...common,
    state,
    draft: node.isDraft === true,
    review: pick(REVIEWS, node.reviewDecision),
    checks: pick(CHECKS, rollup?.state),
    conflict: pick(CONFLICTS, node.mergeable),
    approvals: reviews === null ? null : reviews.filter((review) => review.state === 'APPROVED').length,
    newCommits: newCommitsOf(node),
    reviewAsked: 'viewerLatestReviewRequest' in node ? isObject(node.viewerLatestReviewRequest) : null,
    changesRequested: reviews === null ? null : reviews.filter((review) => review.state === 'CHANGES_REQUESTED').map((review) => review.id),
  };
}

/** A status with a conflict GitHub has not worked out yet, as it is right after a push, taken as what it was before, so a conflict that stays does not read as new each time it comes back. */
export function withKnownConflict(status: Status, before: Status | undefined): Status {
  return status.state === 'open' && status.conflict === null && before?.state === 'open' ? { ...status, conflict: before.conflict } : status;
}
