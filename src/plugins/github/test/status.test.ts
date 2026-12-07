import { describe, expect, it } from 'vitest';
import { answeredNodes, failureOf, queryArgs as prQueryArgs, type GhRun } from '../ask';
import type { Pr } from '../prs';
import { statusOf } from '../status';

/** The fields `FULL_FIELDS` asks, as GitHub gave them for #36274 on 2026-10-21, and for your own PR with no reviews yet on 2026-11-06. */
const OPEN_NODE = {
  state: 'OPEN',
  isDraft: false,
  reviewDecision: 'REVIEW_REQUIRED',
  mergeable: 'MERGEABLE',
  commits: { nodes: [{ commit: { statusCheckRollup: { state: 'SUCCESS' } } }] },
  headRefOid: 'f8681c0cc76829e0bc2b4dc6656672edba84e62f',
  latestOpinionatedReviews: { nodes: [] },
  viewerDidAuthor: true,
  viewerLatestReview: null,
  viewerLatestReviewRequest: null,
};

/** `OPEN_NODE` as a status. */
const OPEN_STATUS = { state: 'open', role: 'own', draft: false, review: 'review-required', checks: 'passed', conflict: false, approvals: 0, newCommits: false, reviewAsked: false, changesRequested: [] };

/** Someone else's open PR, as GitHub gave #36767's reviews on 2026-11-06: one approval, one request for changes, on the head's parent. */
const REVIEWED_NODE = {
  ...OPEN_NODE,
  reviewDecision: 'CHANGES_REQUESTED',
  viewerDidAuthor: false,
  latestOpinionatedReviews: {
    nodes: [
      { id: 'PRR_a', state: 'APPROVED' },
      { id: 'PRR_b', state: 'CHANGES_REQUESTED' },
    ],
  },
  viewerLatestReview: { state: 'CHANGES_REQUESTED', commit: { oid: 'fddcc96' } },
};

/** What `gh` printed on 2026-10-21, exiting 1, asked in this module's form about #36274 and a PR number that does not exist; `locations` left out of the error. */
const PARTLY_FOUND = JSON.stringify({
  data: { r0: { p36274: OPEN_NODE, p999999: null } },
  errors: [{ type: 'NOT_FOUND', path: ['r0', 'p999999'], message: 'Could not resolve to a PullRequest with the number of 999999.' }],
});

const pr = (number: number, repository = 'acme/app'): Pr => ({ repository, number, url: `https://github.com/${repository}/pull/${number}` });

describe('prQueryArgs', () => {
  it('asks each PR under its repository, the owner and name as variables', () => {
    expect(prQueryArgs([pr(1), pr(7, 'acme/lib'), pr(2)], 'state')).toEqual([
      '-f',
      'query=query($o0:String!,$n0:String!,$o1:String!,$n1:String!){r0:repository(owner:$o0,name:$n0){p1:pullRequest(number:1){state} p2:pullRequest(number:2){state}} r1:repository(owner:$o1,name:$n1){p7:pullRequest(number:7){state}}}',
      '-f',
      'o0=acme',
      '-f',
      'n0=app',
      '-f',
      'o1=acme',
      '-f',
      'n1=lib',
    ]);
  });

  it('leaves out a repository that is not owner/name', () => {
    expect(prQueryArgs([pr(1, 'nobody'), pr(2, 'a/b/c'), pr(3)], 'state')[1]).toBe('query=query($o0:String!,$n0:String!){r0:repository(owner:$o0,name:$n0){p3:pullRequest(number:3){state}}}');
  });
});

describe('answeredNodes', () => {
  it('reads what GitHub found when it did not find everything, each PR under its key', () => {
    const nodes = answeredNodes(PARTLY_FOUND, [pr(36274, 'ScientaNL/scienta'), pr(999999, 'ScientaNL/scienta')]);
    expect(nodes).toEqual(
      new Map([
        ['github.com/scientanl/scienta#36274', OPEN_NODE],
        ['github.com/scientanl/scienta#999999', null],
      ]),
    );
  });

  // A repository GitHub does not find is null where its field would be, as it answered for one that day.
  it('reads every PR of a repository GitHub did not find as not found', () => {
    const answer = JSON.stringify({ data: { r0: { p1: { state: 'MERGED' } }, r1: null } });
    expect(answeredNodes(answer, [pr(1), pr(5, 'acme/gone')])).toEqual(
      new Map([
        ['github.com/acme/app#1', { state: 'MERGED' }],
        ['github.com/acme/gone#5', null],
      ]),
    );
  });

  it('is null for an answer that is not JSON, or has no data', () => {
    expect(answeredNodes('', [pr(1)])).toBeNull();
    expect(answeredNodes('<html>502</html>', [pr(1)])).toBeNull();
    expect(answeredNodes(JSON.stringify({ message: 'Bad credentials', status: '401' }), [pr(1)])).toBeNull();
  });
});

describe('statusOf', () => {
  it('reads an open PR', () => {
    expect(statusOf(OPEN_NODE)).toEqual(OPEN_STATUS);
  });

  it('reads someone else’s PR you reviewed: its approvals, the reviews asking for changes, and the commits since your review', () => {
    expect(statusOf(REVIEWED_NODE)).toEqual({ ...OPEN_STATUS, role: 'reviewing', review: 'changes-requested', approvals: 1, newCommits: true, reviewAsked: false, changesRequested: ['PRR_b'] });
    expect(statusOf({ ...REVIEWED_NODE, viewerLatestReview: { state: 'APPROVED', commit: { oid: OPEN_NODE.headRefOid } } })).toMatchObject({ newCommits: false });
  });

  it('reads your role: someone else’s PR you are asked to review, one with neither a review nor a request, and a pending review as none', () => {
    const others = { ...OPEN_NODE, viewerDidAuthor: false };
    expect(statusOf({ ...others, viewerLatestReviewRequest: { id: 'RRQ_a' } })).toMatchObject({ role: 'reviewing', reviewAsked: true });
    expect(statusOf(others)).toMatchObject({ role: 'other', newCommits: false });
    expect(statusOf({ ...others, viewerLatestReview: { state: 'PENDING', commit: { oid: 'fddcc96' } } })).toMatchObject({ role: 'other', newCommits: false });
  });

  it('reads the role and review fields GitHub leaves out as not known', () => {
    const bare = Object.fromEntries(Object.entries(OPEN_NODE).filter(([field]) => !['viewerDidAuthor', 'viewerLatestReview', 'viewerLatestReviewRequest', 'latestOpinionatedReviews'].includes(field)));
    expect(statusOf(bare)).toMatchObject({ role: null, approvals: null, newCommits: null, reviewAsked: null, changesRequested: null });
    expect(statusOf({ ...REVIEWED_NODE, headRefOid: null })).toMatchObject({ newCommits: null });
  });

  it('reads each of GitHub’s words for the checks, the review and a conflict', () => {
    const checks = (state: string) => statusOf({ ...OPEN_NODE, commits: { nodes: [{ commit: { statusCheckRollup: { state } } }] } });
    expect(checks('FAILURE')).toMatchObject({ checks: 'failed' });
    expect(checks('ERROR')).toMatchObject({ checks: 'failed' });
    expect(checks('PENDING')).toMatchObject({ checks: 'running' });
    expect(checks('EXPECTED')).toMatchObject({ checks: 'running' });
    expect(statusOf({ ...OPEN_NODE, reviewDecision: 'APPROVED' })).toMatchObject({ review: 'approved' });
    expect(statusOf({ ...OPEN_NODE, reviewDecision: 'CHANGES_REQUESTED' })).toMatchObject({ review: 'changes-requested' });
    expect(statusOf({ ...OPEN_NODE, mergeable: 'CONFLICTING' })).toMatchObject({ conflict: true });
    expect(statusOf({ ...OPEN_NODE, isDraft: true })).toMatchObject({ draft: true });
  });

  it('reads what GitHub leaves out or does not know as null', () => {
    expect(statusOf({ ...OPEN_NODE, reviewDecision: null, mergeable: 'UNKNOWN', commits: { nodes: [{ commit: { statusCheckRollup: null } }] } })).toEqual({
      ...OPEN_STATUS,
      review: null,
      checks: null,
      conflict: null,
    });
    expect(statusOf({ ...OPEN_NODE, commits: { nodes: [] } })).toMatchObject({ checks: null });
    expect(statusOf({ ...OPEN_NODE, reviewDecision: 'constructor' })).toMatchObject({ review: null });
  });

  it('carries the state and your role alone for a PR merged or closed', () => {
    expect(statusOf({ ...OPEN_NODE, state: 'MERGED' })).toEqual({ state: 'merged', role: 'own' });
    expect(statusOf({ ...REVIEWED_NODE, state: 'CLOSED' })).toEqual({ state: 'closed', role: 'reviewing' });
    expect(statusOf({ state: 'CLOSED' })).toEqual({ state: 'closed', role: null });
  });

  it('reads the title and the author, a person’s name where they set one, open, merged or closed', () => {
    const named = { ...OPEN_NODE, title: 'Scheduler tick per host', author: { login: 'jan', name: 'Jan Jansen' } };
    expect(statusOf(named)).toEqual({ ...OPEN_STATUS, title: 'Scheduler tick per host', author: { login: 'jan', name: 'Jan Jansen' } });
    expect(statusOf({ ...named, state: 'MERGED' })).toEqual({ state: 'merged', role: 'own', title: 'Scheduler tick per host', author: { login: 'jan', name: 'Jan Jansen' } });
  });

  // The dates as GitHub gave them for cli/cli #9000 (merged), #15035 (closed) and #15040 (open) on 2026-11-12: a merged PR's closedAt is its mergedAt.
  it('reads when a PR was opened, and when a merged or closed one settled', () => {
    const merged = { ...OPEN_NODE, state: 'MERGED', createdAt: '2024-04-25T13:32:21Z', mergedAt: '2024-04-29T16:15:49Z', closedAt: '2024-04-29T16:15:49Z' };
    expect(statusOf(merged)).toEqual({ state: 'merged', role: 'own', openedAt: '2024-04-25T13:32:21Z', settledAt: '2024-04-29T16:15:49Z' });
    const closed = { ...OPEN_NODE, state: 'CLOSED', createdAt: '2026-11-12T03:17:32Z', mergedAt: null, closedAt: '2026-11-12T03:17:46Z' };
    expect(statusOf(closed)).toEqual({ state: 'closed', role: 'own', openedAt: '2026-11-12T03:17:32Z', settledAt: '2026-11-12T03:17:46Z' });
    const open = { ...OPEN_NODE, createdAt: '2026-11-12T14:03:59Z', mergedAt: null, closedAt: null };
    expect(statusOf(open)).toEqual({ ...OPEN_STATUS, openedAt: '2026-11-12T14:03:59Z' });
  });

  it('leaves out a date GitHub did not give', () => {
    const merged = statusOf({ ...OPEN_NODE, state: 'MERGED' });
    expect(merged).not.toHaveProperty('openedAt');
    expect(merged).not.toHaveProperty('settledAt');
    expect(statusOf({ ...OPEN_NODE, state: 'MERGED', createdAt: null, mergedAt: 7 })).not.toHaveProperty('settledAt');
  });

  // GitHub gives a bot no `name`, as `... on User` leaves it out, a person who set none an empty one, and a deleted account as a null author.
  it('reads an author with no name as their login alone, and leaves out what GitHub did not give', () => {
    expect(statusOf({ ...OPEN_NODE, author: { login: 'renovate' } })).toMatchObject({ author: { login: 'renovate', name: null } });
    expect(statusOf({ ...OPEN_NODE, author: { login: 'jan', name: '' } })).toMatchObject({ author: { login: 'jan', name: null } });
    const unnamed = statusOf({ ...OPEN_NODE, author: null, title: null });
    expect(unnamed).not.toHaveProperty('author');
    expect(unnamed).not.toHaveProperty('title');
  });

  it('is null for a PR GitHub did not find, or a state it does not name', () => {
    expect(statusOf(null)).toBeNull();
    expect(statusOf({ state: 'DRAFT' })).toBeNull();
  });
});

describe('failureOf', () => {
  const run = (code: number | null, stderr = ''): GhRun => ({ code, stdout: '', stderr });

  it('names a missing gh and a missing login', () => {
    expect(failureOf(run(127, 'claude-ui-gh: exec: gh: not found\n'))).toBe('gh was not found');
    expect(failureOf(run(4, 'To get started with GitHub CLI, please run:  gh auth login\n'))).toBe('gh is not logged in; run gh auth login');
  });

  it('says what gh said last, otherwise how it ended', () => {
    expect(failureOf(run(1, 'gh: Bad credentials (HTTP 401)\n'))).toBe('Bad credentials (HTTP 401)');
    expect(failureOf(run(1))).toBe('gh ended with exit code 1');
    expect(failureOf(run(null))).toBe('gh ended without an exit code');
  });

  it('says a call it stopped took too long, whatever it had printed', () => {
    expect(failureOf({ ...run(null, 'gh: still going\n'), stopped: true })).toBe('gh did not answer in 25 s');
  });
});
