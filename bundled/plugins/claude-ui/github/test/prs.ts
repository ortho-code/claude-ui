import type { HandedRecord } from '@ortho-code/claude-ui-plugin-kit';

/** A `pr-link` record naming PR `n` of acme/app. */
export const linked = (n: number): HandedRecord => ({ kind: 'record', record: { type: 'pr-link', prNumber: n, prRepository: 'acme/app', prUrl: `https://github.com/acme/app/pull/${n}` } });

/** Your own open PR with a conflict and two approvals, called "Fix the login", as GitHub answers for it. */
export const CONFLICTED = {
  state: 'OPEN',
  title: 'Fix the login',
  author: { login: 'acme-dev', name: 'Acme Developer' },
  createdAt: '2026-12-01T09:00:00Z',
  isDraft: false,
  reviewDecision: 'APPROVED',
  mergeable: 'CONFLICTING',
  commits: { nodes: [{ commit: { statusCheckRollup: { state: 'SUCCESS' } } }] },
  headRefOid: 'abc',
  latestOpinionatedReviews: { nodes: [{ id: 'R1', state: 'APPROVED' }, { id: 'R2', state: 'APPROVED' }] },
  viewerDidAuthor: true,
  viewerLatestReview: null,
  viewerLatestReviewRequest: null,
};

/** Your own merged PR, called "Old fix", as GitHub answers for it. */
export const MERGED = { state: 'MERGED', title: 'Old fix', viewerDidAuthor: true, viewerLatestReview: null, viewerLatestReviewRequest: null, mergedAt: '2026-11-30T10:00:00Z' };
