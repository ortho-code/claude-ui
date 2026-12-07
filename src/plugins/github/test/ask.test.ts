import { describe, expect, it } from 'vitest';
import { askGithub } from '../ask';
import { keyOf, type Pr } from '../prs';
import type { Status } from '../status';
import { fakeGh } from './fake-gh';

/** Your own open PR, as GitHub gave #36274's fields on 2026-10-21. */
const OPEN_NODE = {
  state: 'OPEN',
  isDraft: false,
  reviewDecision: 'REVIEW_REQUIRED',
  mergeable: 'MERGEABLE',
  commits: { nodes: [{ commit: { statusCheckRollup: { state: 'SUCCESS' } } }] },
  headRefOid: 'f8681c0',
  latestOpinionatedReviews: { nodes: [] },
  viewerDidAuthor: true,
  viewerLatestReview: null,
  viewerLatestReviewRequest: null,
};
const OPEN_STATUS: Status = { state: 'open', role: 'own', draft: false, review: 'review-required', checks: 'passed', conflict: false, approvals: 0, newCommits: false, reviewAsked: false, changesRequested: [] };
const merged = { ...OPEN_NODE, state: 'MERGED' };
const closed = { ...OPEN_NODE, state: 'CLOSED' };

const pr = (number: number, repository = 'acme/app'): Pr => ({ repository, number, url: `https://github.com/${repository}/pull/${number}` });
const key = (number: number): string => keyOf(pr(number));

describe('askGithub', () => {
  it('asks every PR not seen its state first, then the open ones every field', async () => {
    const { gh, asks } = fakeGh({ 'acme/app#1': merged, 'acme/app#2': OPEN_NODE, 'acme/app#3': closed });
    const { statuses, problem } = await askGithub([pr(1), pr(2), pr(3)], new Map(), gh);
    expect(asks).toEqual([
      { full: false, refs: ['acme/app#1', 'acme/app#2', 'acme/app#3'] },
      { full: true, refs: ['acme/app#2'] },
    ]);
    expect(problem).toBeNull();
    expect(Object.fromEntries(statuses)).toEqual({ [key(1)]: { state: 'merged', role: 'own' }, [key(2)]: OPEN_STATUS, [key(3)]: { state: 'closed', role: 'own' } });
  });

  it('asks again only what was not seen merged: an open PR every field, a closed one its state', async () => {
    const { gh, asks } = fakeGh({ 'acme/app#1': merged, 'acme/app#2': OPEN_NODE, 'acme/app#3': closed });
    const seen = new Map<string, Status>([
      [key(1), { state: 'merged', role: 'own' }],
      [key(2), OPEN_STATUS],
      [key(3), { state: 'closed', role: 'own' }],
    ]);
    await askGithub([pr(1), pr(2), pr(3)], seen, gh);
    expect(asks).toEqual([
      { full: true, refs: ['acme/app#2'] },
      { full: false, refs: ['acme/app#3'] },
    ]);
  });

  it('keeps the conflict seen before while GitHub is still working one out after a push', async () => {
    const { gh } = fakeGh({ 'acme/app#2': { ...OPEN_NODE, mergeable: 'UNKNOWN' } });
    const { statuses } = await askGithub([pr(2)], new Map([[key(2), { ...OPEN_STATUS, conflict: true }]]), gh);
    expect(statuses.get(key(2))).toMatchObject({ conflict: true });
  });

  it('gives no status for a PR GitHub did not find, and still the others’', async () => {
    const { gh } = fakeGh({ 'acme/app#1': merged });
    const { statuses } = await askGithub([pr(1), pr(2)], new Map(), gh);
    expect([...statuses.keys()]).toEqual([key(1)]);
  });

  it('says why when gh does not answer, keeping what was seen', async () => {
    const { gh, state } = fakeGh({});
    state.failure = { code: 4, stdout: '', stderr: 'To get started with GitHub CLI, please run:  gh auth login\n' };
    const { statuses, problem } = await askGithub([pr(2)], new Map([[key(2), OPEN_STATUS]]), gh);
    expect(problem).toBe('gh is not logged in; run gh auth login');
    expect(statuses.get(key(2))).toEqual(OPEN_STATUS);
  });

  it('asks the state alone 100 PRs a request, and every field 25', async () => {
    const prs = Array.from({ length: 130 }, (_, at) => pr(at + 1));
    const { gh, asks } = fakeGh(Object.fromEntries(prs.map((each) => [`acme/app#${each.number}`, OPEN_NODE])));
    await askGithub(prs, new Map(), gh);
    expect(asks.map((asked) => [asked.full, asked.refs.length])).toEqual([
      [false, 100],
      [false, 30],
      [true, 25],
      [true, 25],
      [true, 25],
      [true, 25],
      [true, 25],
      [true, 5],
    ]);
  });

  it('asks a PR spelt with other capitals once, and never one whose repository is not owner/name', async () => {
    const { gh, asks } = fakeGh({ 'acme/app#1': merged });
    await askGithub([pr(1), pr(1, 'Acme/App'), pr(2, 'nobody')], new Map(), gh);
    expect(asks).toEqual([{ full: false, refs: ['acme/app#1'] }]);
  });

  it('asks nothing for no PRs', async () => {
    const { gh, asks } = fakeGh({});
    await askGithub([], new Map(), gh);
    expect(asks).toEqual([]);
  });
});
