import { describe, it, expect } from 'vitest';

import type { NeedsYouRegistry } from '../../../../src/shared/status/needs-you';
import { approvalsIn, FIND_FOR_MS, findKey, firesForRole, linkedPrs, nextAsk, NO_PR_STATUS, prDetails, prMark, prRoleOf, prStatesOf, prUntoldStatesOf, prVerdict, reviewsAskingOf, rollUpPrTone, stillToFind, verdictOf, withNames, type PrInk, type PrRules, type PrVerdict, type PrWords } from '../../../../src/renderer/status/pr-status';
import type { Approvals } from '../../../../src/shared/sessions/prs';
import type { PrRef, PrStatus, PrStatusRead, SessionPr } from '../../../../src/shared/types';
import { bundledNeedsYou } from '../../../renderer/support/needs-you';

/** The needs-you types as shipped, whose roles say whose turn a PR's state is. */
const REGISTRY = bundledNeedsYou();

/** What a verdict is judged by: the approvals given, and the shipped needs-you types. */
const rules = (approvals: Approvals = GITHUB_DECIDES): PrRules => ({ approvals, registry: REGISTRY });

/** An open PR waiting on nobody: not a draft, approved, its checks passed, no conflict. */
function open(overrides: Partial<Extract<PrStatus, { state: 'open' }>> = {}): PrStatus {
  return { state: 'open', role: 'own', draft: false, review: 'approved', checks: 'passed', conflict: false, approvals: 1, newCommits: false, reviewAsked: false, changesRequested: [], ...overrides };
}

/** No repository needs a number of approvals: GitHub's decision alone says approved. */
const GITHUB_DECIDES: Approvals = {};

/** The repository the PRs here are in needs two approvals, written in another case than the PRs spell it. */
const TWO: Approvals = { 'Acme/App': 2 };

/** A verdict whose state is yours to act on, or no one's: no look, and waiting on nobody. */
const plain = (tone: PrInk, words: PrWords | null): PrVerdict => ({ tone, words, look: null, waitsOn: null });

/** The verdict of `status` by the shipped needs-you types' roles, for your role on it. */
const verdict = (status: PrStatus | null, required: number | null = null): PrVerdict => prVerdict(status, required, firesForRole(REGISTRY, status?.role ?? null));

describe('prVerdict', () => {
  it('is normal with no words while its status is not known', () => {
    expect(verdict(null)).toEqual(plain('normal', null));
  });

  it('mutes a merged or a closed PR, whoever it is', () => {
    expect(verdict({ state: 'merged', role: 'own' })).toEqual(plain('muted', 'merged'));
    expect(verdict({ state: 'closed', role: 'other' })).toEqual(plain('muted', 'closed'));
  });

  it('is danger for failed checks or a conflict, over everything below', () => {
    expect(verdict(open({ checks: 'failed', review: 'changes-requested', draft: true }))).toEqual(plain('danger', 'checks failed'));
    expect(verdict(open({ conflict: true, review: 'changes-requested' }))).toEqual(plain('danger', 'merge conflict'));
  });

  it('is attention for changes requested, over a draft and running checks', () => {
    expect(verdict(open({ review: 'changes-requested', draft: true, checks: 'running' }))).toEqual(plain('attention', 'changes requested'));
  });

  it('is positive only when approved, not a draft, its checks passed or none, and no conflict', () => {
    expect(verdict(open())).toEqual(plain('positive', 'approved'));
    expect(verdict(open({ checks: null }))).toEqual(plain('positive', 'approved'));
    expect(verdict(open({ draft: true }))).toEqual(plain('normal', 'draft'));
    expect(verdict(open({ checks: 'running' }))).toEqual(plain('normal', 'checks running'));
    expect(verdict(open({ conflict: null }))).toEqual(plain('normal', 'approved'));
  });

  it('is normal while it waits on a review, or has no review decision', () => {
    expect(verdict(open({ review: 'review-required' }))).toEqual(plain('normal', 'review required'));
    expect(verdict(open({ review: null }))).toEqual(plain('normal', 'open'));
  });

  it('reads a PR GitHub calls approved as waiting on a review while it has fewer approvals than its repository needs, or a count not known', () => {
    expect(verdict(open({ approvals: 1 }), 2)).toEqual(plain('normal', 'review required'));
    expect(verdict(open({ approvals: null }), 2)).toEqual(plain('normal', 'review required'));
    expect(verdict(open({ approvals: 2 }), 2)).toEqual(plain('positive', 'approved'));
  });

  it('never reads approved where GitHub does not, whatever the count', () => {
    expect(verdict(open({ review: 'review-required', approvals: 3 }), 2)).toEqual(plain('normal', 'review required'));
  });

  // The shipped roles: failing checks, a conflict, changes requested and approved fire for your own PRs only.
  it('leaves a state that is the author’s to act on plain on someone else’s PR, saying it waits on them', () => {
    const waiting = (words: PrWords): PrVerdict => ({ tone: 'normal', words, look: null, waitsOn: 'the author' });
    expect(verdict(open({ role: 'other', conflict: true }))).toEqual(waiting('merge conflict'));
    expect(verdict(open({ role: 'reviewing', review: 'changes-requested' }))).toEqual(waiting('changes requested'));
    expect(verdict(open({ role: 'reviewing' }))).toEqual(waiting('approved'));
  });

  it('inks a PR yours to review again with the look of the type that says so, over a state that waits on the author', () => {
    expect(verdict(open({ role: 'reviewing', review: 'changes-requested', newCommits: true }))).toEqual({ tone: 'again', words: 'new commits since your review', look: 'pr.new-commits', waitsOn: null });
    expect(verdict(open({ role: 'reviewing', review: 'review-required', reviewAsked: true }))).toEqual({ tone: 'again', words: 'your review asked', look: 'pr.review-requested', waitsOn: null });
  });

  it('follows roles changed in the needs-you types', () => {
    const reviewerToo: NeedsYouRegistry = { ...REGISTRY, types: REGISTRY.types.map((type) => (type.id === 'pr.approved' ? { ...type, roles: ['own', 'reviewing'] } : type)) };
    expect(prVerdict(open({ role: 'reviewing' }), null, firesForRole(reviewerToo, 'reviewing'))).toEqual(plain('positive', 'approved'));
  });

  it('leaves a PR plain, waiting on nobody it can name, while your role on it is not known', () => {
    expect(verdict(open({ role: null, checks: 'failed' }))).toEqual(plain('normal', 'checks failed'));
  });
});

describe('rollUpPrTone', () => {
  it('takes whatever most needs a person, a PR yours to review again after one ready to merge', () => {
    expect(rollUpPrTone(['muted', 'normal', 'again', 'positive', 'attention', 'danger'])).toBe('danger');
    expect(rollUpPrTone(['muted', 'normal', 'again', 'positive', 'attention'])).toBe('attention');
    expect(rollUpPrTone(['muted', 'normal', 'again', 'positive'])).toBe('positive');
    expect(rollUpPrTone(['muted', 'normal', 'again'])).toBe('again');
    expect(rollUpPrTone(['muted', 'normal'])).toBe('normal');
  });

  it('is muted when every PR is', () => {
    expect(rollUpPrTone(['muted', 'muted'])).toBe('muted');
  });

  it('is normal for none', () => {
    expect(rollUpPrTone([])).toBe('normal');
  });
});

const linked = (repository: string, number: number): SessionPr => ({ repository, number, url: `https://github.com/${repository}/pull/${number}` });

describe('linkedPrs', () => {
  it('names every PR the sessions link once, in the order first named', () => {
    const sessions = [{ prs: [linked('acme/app', 2), linked('acme/app', 1)] }, { prs: [] }, { prs: [linked('acme/lib', 2), linked('acme/app', 2)] }];
    expect(linkedPrs(sessions)).toEqual([
      { repository: 'acme/app', number: 2 },
      { repository: 'acme/app', number: 1 },
      { repository: 'acme/lib', number: 2 },
    ]);
  });

  it('names a PR the sessions spell with other capitals once, as first spelt', () => {
    expect(linkedPrs([{ prs: [linked('Acme/App', 1)] }, { prs: [linked('acme/app', 1)] }])).toEqual([{ repository: 'Acme/App', number: 1 }]);
  });
});

describe('verdictOf', () => {
  const pr: PrRef = { repository: 'acme/app', number: 1 };

  it('reads the PR’s status from the answer, and no status for one it lacks', () => {
    expect(verdictOf(pr, { statuses: { 'acme/app#1': { state: 'merged', role: 'own' } }, problem: null }, rules())).toEqual(plain('muted', 'merged'));
    expect(verdictOf(pr, NO_PR_STATUS, rules())).toEqual(plain('normal', null));
  });

  it('reads no status while main could not ask, whatever the answer still holds', () => {
    expect(verdictOf(pr, { statuses: { 'acme/app#1': { state: 'merged', role: 'own' } }, problem: 'gh was not found' }, rules())).toEqual(plain('normal', null));
  });

  it('reads the status of a PR spelt with other capitals, which main answers under its key', () => {
    expect(verdictOf({ repository: 'Acme/App', number: 1 }, { statuses: { 'acme/app#1': { state: 'merged', role: 'own' } }, problem: null }, rules())).toEqual(plain('muted', 'merged'));
  });

  it('reads with the number the PR’s repository needs, matched in any case', () => {
    const read = { statuses: { 'acme/app#1': open({ approvals: 1 }) }, problem: null };
    expect(verdictOf(pr, read, rules(TWO))).toEqual(plain('normal', 'review required'));
    expect(verdictOf(pr, read, rules({ 'acme/lib': 2 }))).toEqual(plain('positive', 'approved'));
  });

  it('reads whose turn it is by your role on the PR in the answer', () => {
    expect(verdictOf(pr, { statuses: { 'acme/app#1': open({ role: 'other' }) }, problem: null }, rules())).toEqual({ tone: 'normal', words: 'approved', look: null, waitsOn: 'the author' });
  });
});

describe('prStatesOf', () => {
  const pr: PrRef = { repository: 'acme/app', number: 1 };
  const answer = (status: PrStatus): PrStatusRead => ({ statuses: { 'acme/app#1': status }, problem: null });

  it('is the one state of a merged or closed PR', () => {
    expect([...prStatesOf(pr, answer({ state: 'closed', role: 'own' }), GITHUB_DECIDES)]).toEqual(['closed']);
  });

  it('is every state an open PR is in at once', () => {
    const states = prStatesOf(pr, answer(open({ draft: true, review: 'changes-requested', checks: 'failed', conflict: true })), GITHUB_DECIDES);
    expect([...states]).toEqual(['open', 'draft', 'changes-requested', 'checks-failed', 'conflict']);
    expect([...prStatesOf(pr, answer(open({ checks: 'running' })), GITHUB_DECIDES)]).toEqual(['open', 'approved', 'checks-running']);
    expect([...prStatesOf(pr, answer(open({ role: 'reviewing', newCommits: true, reviewAsked: true })), GITHUB_DECIDES)]).toEqual(['open', 'approved', 'new-commits', 'review-asked']);
  });

  it('holds neither commits since your review nor your review asked while GitHub does not know them', () => {
    expect([...prStatesOf(pr, answer(open({ role: 'reviewing', newCommits: null, reviewAsked: null })), GITHUB_DECIDES)]).toEqual(['open', 'approved']);
  });

  it('counts approved only with as many approvals as the repository needs', () => {
    expect(prStatesOf(pr, answer(open({ approvals: 1 })), { 'acme/app': 2 }).has('approved')).toBe(false);
    expect(prStatesOf(pr, answer(open({ approvals: 2 })), { 'acme/app': 2 }).has('approved')).toBe(true);
  });

  it('is empty for a PR the answer lacks, and while main could not ask', () => {
    expect(prStatesOf(pr, NO_PR_STATUS, GITHUB_DECIDES).size).toBe(0);
    expect(prStatesOf(pr, { statuses: { 'acme/app#1': { state: 'merged', role: 'own' } }, problem: 'gh was not found' }, GITHUB_DECIDES).size).toBe(0);
  });
});

describe('prUntoldStatesOf', () => {
  const pr: PrRef = { repository: 'acme/app', number: 1 };
  const answer = (status: PrStatus): PrStatusRead => ({ statuses: { 'acme/app#1': status }, problem: null });

  it('is the states of an open PR whose field GitHub left out: commits since your review, your review asked, and approved where a number is needed', () => {
    expect([...prUntoldStatesOf(pr, answer(open({ newCommits: null, reviewAsked: null, approvals: null })), { 'acme/app': 2 })]).toEqual(['new-commits', 'review-asked', 'approved']);
    expect([...prUntoldStatesOf(pr, answer(open({ approvals: null })), GITHUB_DECIDES)]).toEqual([]);
    expect([...prUntoldStatesOf(pr, answer({ state: 'merged', role: 'own' }), { 'acme/app': 2 })]).toEqual([]);
  });
});

describe('reviewsAskingOf', () => {
  const pr: PrRef = { repository: 'acme/app', number: 1 };
  const answer = (status: PrStatus, problem: string | null = null): PrStatusRead => ({ statuses: { 'acme/app#1': status }, problem });

  it('is the reviews asking for changes on an open PR, none on a merged one, and not known where GitHub did not say or main could not ask', () => {
    expect(reviewsAskingOf(pr, answer(open({ review: 'changes-requested', changesRequested: ['PRR_a'] })))).toEqual(['PRR_a']);
    expect(reviewsAskingOf(pr, answer({ state: 'merged', role: 'own' }))).toEqual([]);
    expect(reviewsAskingOf(pr, answer(open({ changesRequested: null })))).toBeNull();
    expect(reviewsAskingOf(pr, answer(open(), 'gh was not found'))).toBeNull();
  });
});

describe('prRoleOf', () => {
  const pr: PrRef = { repository: 'acme/app', number: 1 };

  it('is your role by the answer, and null while main could not ask', () => {
    expect(prRoleOf(pr, { statuses: { 'acme/app#1': open({ role: 'reviewing' }) }, problem: null })).toBe('reviewing');
    expect(prRoleOf(pr, { statuses: { 'acme/app#1': open({ role: 'reviewing' }) }, problem: 'gh was not found' })).toBeNull();
  });
});

describe('prDetails', () => {
  const pr: PrRef = { repository: 'acme/app', number: 1 };
  /** A date as an ISO time, so what the details make of a moment shows plainly. */
  const iso = (at: number): string => new Date(at).toISOString();
  const details = (status: PrStatus, approvals = GITHUB_DECIDES): string[] => prDetails(pr, { statuses: { 'acme/app#1': status }, problem: null }, rules(approvals), iso);

  it('says when a merged or closed PR settled after its state, and since when an open one is open last, where known', () => {
    expect(details({ state: 'merged', role: 'own', openedAt: '2026-11-02T09:00:00.000Z', settledAt: '2026-11-09T13:02:00.000Z' })).toEqual(['merged 2026-11-09T13:02:00.000Z']);
    expect(details({ ...open(), openedAt: '2026-11-10T07:30:00.000Z' }).at(-1)).toBe('open since 2026-11-10T07:30:00.000Z');
    expect(details({ state: 'closed', role: 'own' })).toEqual(['closed']);
  });

  it('names the role only for a PR that is not yours', () => {
    expect(details({ state: 'closed', role: 'own' })).toEqual(['closed']);
    expect(details({ state: 'closed', role: 'reviewing' })).toEqual(['reviewing', 'closed']);
    expect(details({ state: 'closed', role: 'other' })).toEqual(['someone else’s', 'closed']);
    expect(details({ state: 'closed', role: null })).toEqual(['closed']);
  });

  it('names who a PR not yours is by, in place of "someone else’s", with "reviewing" for one you review', () => {
    const jan = { login: 'jan', name: 'Jan Jansen' };
    expect(details({ state: 'closed', role: 'other', author: jan })).toEqual(['by Jan Jansen', 'closed']);
    expect(details({ state: 'closed', role: 'reviewing', author: jan })).toEqual(['by Jan Jansen', 'reviewing', 'closed']);
    expect(details({ state: 'closed', role: 'other', author: { login: 'renovate', name: null } })).toEqual(['by renovate', 'closed']);
    expect(details({ state: 'closed', role: 'own', author: jan })).toEqual(['closed']);
  });

  it('counts an open PR’s approvals against its repository’s number, and alone without one', () => {
    expect(details(open({ review: 'changes-requested', approvals: 1 }), TWO)).toEqual(['changes requested', '1 of 2 approvals']);
    expect(details(open({ review: 'review-required', approvals: 0 }), TWO)).toEqual(['review required', '0 of 2 approvals']);
    expect(details(open({ approvals: 1 }))).toEqual(['approved', '1 approval']);
    expect(details(open({ approvals: 3 }))).toEqual(['approved', '3 approvals']);
    expect(details(open({ review: 'review-required', approvals: 0 }))).toEqual(['review required']);
    expect(details(open({ approvals: null }), TWO)).toEqual(['review required']);
  });

  it('says who a state that is not yours to act on waits on, after the state', () => {
    expect(details(open({ role: 'reviewing', review: 'changes-requested', approvals: 0 }))).toEqual(['reviewing', 'changes requested', 'waiting on the author']);
    expect(details(open({ role: 'reviewing', newCommits: true, approvals: 0 }))).toEqual(['reviewing', 'new commits since your review']);
  });

  it('says nothing while main could not ask, or for a PR it has no status for', () => {
    expect(prDetails(pr, { statuses: { 'acme/app#1': open() }, problem: 'gh was not found' }, rules(), iso)).toEqual([]);
    expect(prDetails(pr, NO_PR_STATUS, rules(), iso)).toEqual([]);
  });
});

describe('stillToFind', () => {
  const at = '2026-11-09T09:00:00.000Z';
  const sessions = [{ id: 's1', prCreates: [{ repository: 'acme/app', head: 'fix', at }], postedNodes: [], postedNumbers: [] }, { id: 's2', prCreates: [], postedNodes: [], postedNumbers: [] }];

  it('looks for a PR opened in the browser until 30 days after the command, with the session that opened it', () => {
    const now = Date.parse(at);
    expect(stillToFind(sessions, new Set(), now + FIND_FOR_MS - 1)).toEqual([{ id: 's1', repository: 'acme/app', head: 'fix', at }]);
    expect(stillToFind(sessions, new Set(), now + FIND_FOR_MS)).toEqual([]);
  });

  it('no longer looks for one found', () => {
    const found = new Set([findKey({ id: 's1', repository: 'Acme/App', head: 'fix', at })]);
    expect(stillToFind(sessions, found, Date.parse(at))).toEqual([]);
  });

  it('looks for the PR a review posted by its id belongs to, as long and until found, beside the ones opened in the browser', () => {
    const posted = [{ id: 's3', prCreates: [], postedNodes: [{ node: 'PRR_kwDOAAAAAAAAAAAAone', at }], postedNumbers: [] }];
    const now = Date.parse(at);
    expect(stillToFind(posted, new Set(), now + FIND_FOR_MS - 1)).toEqual([{ id: 's3', node: 'PRR_kwDOAAAAAAAAAAAAone', at }]);
    expect(stillToFind(posted, new Set(), now + FIND_FOR_MS)).toEqual([]);
    expect(stillToFind(posted, new Set([findKey({ id: 's3', node: 'PRR_kwDOAAAAAAAAAAAAone', at })]), now)).toEqual([]);
  });

  it('looks for the PR a comment posted by number may be, as long and until settled, whatever the repository’s capitals', () => {
    const posted = [{ id: 's4', prCreates: [], postedNodes: [], postedNumbers: [{ repository: 'acme/app', number: 7, at }] }];
    const now = Date.parse(at);
    expect(stillToFind(posted, new Set(), now + FIND_FOR_MS - 1)).toEqual([{ id: 's4', repository: 'acme/app', number: 7, at }]);
    expect(stillToFind(posted, new Set(), now + FIND_FOR_MS)).toEqual([]);
    expect(stillToFind(posted, new Set([findKey({ id: 's4', repository: 'Acme/App', number: 7, at })]), now)).toEqual([]);
  });

  it('tells a number from a create on the same repository', () => {
    expect(findKey({ id: 's1', repository: 'acme/app', number: 7, at })).not.toBe(findKey({ id: 's1', repository: 'acme/app', head: '7', at }));
  });
});

describe('withNames', () => {
  it('takes each PR’s title and author from the statuses that give them, keeping what the others were last called', () => {
    const jan = { login: 'jan', name: null };
    const before = new Map([
      ['acme/app#1', { title: 'Old title', author: jan }],
      ['acme/app#2', { title: 'Kept' }],
    ]);
    const statuses: Record<string, PrStatus> = { 'acme/app#1': { state: 'merged', role: 'own', title: 'New title' }, 'acme/app#2': { state: 'merged', role: 'own' }, 'acme/app#3': { state: 'closed', role: null, author: jan } };
    expect(withNames(before, statuses)).toEqual(
      new Map([
        ['acme/app#1', { title: 'New title', author: jan }],
        ['acme/app#2', { title: 'Kept' }],
        ['acme/app#3', { author: jan }],
      ]),
    );
  });
});

describe('approvalsIn', () => {
  it('is no number for any repository before the settings are read', () => {
    expect(approvalsIn(null)).toEqual({});
  });
});

describe('prMark', () => {
  const prs: PrRef[] = [1, 2, 3].map((number) => ({ repository: 'acme/app', number }));
  const read = (statuses: Record<string, PrStatus>, problem: string | null = null) => ({ statuses, problem });

  it('takes the roll-up tone, and counts only the PRs that set it, by state', () => {
    expect(prMark(prs, read({ 'acme/app#1': open({ checks: 'failed' }), 'acme/app#2': open({ conflict: true }), 'acme/app#3': { state: 'merged', role: 'own' } }), rules())).toEqual({
      tone: 'danger',
      look: null,
      says: '1 with failing checks, 1 with a merge conflict',
    });
    expect(prMark(prs, read({ 'acme/app#1': { state: 'merged', role: 'own' }, 'acme/app#2': { state: 'merged', role: 'own' }, 'acme/app#3': { state: 'closed', role: 'own' } }), rules())).toEqual({
      tone: 'muted',
      look: null,
      says: '2 merged, 1 closed',
    });
  });

  it('is normal and says nothing while no PR has a status', () => {
    expect(prMark(prs, NO_PR_STATUS, rules())).toEqual({ tone: 'normal', look: null, says: null });
  });

  it('counts a PR with no status as normal beside the others, naming only those it has words for', () => {
    expect(prMark(prs, read({ 'acme/app#1': open({ review: 'review-required' }), 'acme/app#3': { state: 'merged', role: 'own' } }), rules())).toEqual({ tone: 'normal', look: null, says: '1 awaiting review' });
  });

  it('counts an approval below its repository’s number as awaiting review', () => {
    expect(prMark(prs, read({ 'acme/app#1': open({ approvals: 1 }), 'acme/app#2': open({ approvals: 2 }) }), rules(TWO))).toEqual({ tone: 'positive', look: null, says: '1 approved' });
    expect(prMark(prs, read({ 'acme/app#1': open({ approvals: 1 }) }), rules(TWO))).toEqual({ tone: 'normal', look: null, says: '1 awaiting review' });
  });

  it('counts a PR whose state is someone else’s to act on by who it waits on, and takes the look of one yours to review again', () => {
    expect(prMark(prs, read({ 'acme/app#1': open({ role: 'other', conflict: true }), 'acme/app#2': open({ role: 'reviewing', review: 'review-required' }) }), rules())).toEqual({ tone: 'normal', look: null, says: '1 waiting on the author, 1 awaiting review' });
    expect(prMark(prs, read({ 'acme/app#1': open({ role: 'other', conflict: true }), 'acme/app#2': open({ role: 'reviewing', newCommits: true }) }), rules())).toEqual({ tone: 'again', look: 'pr.new-commits', says: '1 with new commits since your review' });
  });

  it('is normal and says why when main could not ask, whatever statuses it still holds', () => {
    expect(prMark(prs, read({ 'acme/app#1': open({ checks: 'failed' }) }, 'gh was not found'), rules())).toEqual({ tone: 'normal', look: null, says: 'no status: gh was not found' });
  });
});

describe('nextAsk', () => {
  const prs: PrRef[] = [
    { repository: 'acme/app', number: 1 },
    { repository: 'acme/app', number: 2 },
  ];
  const read = (one: PrStatus | undefined, two: PrStatus | undefined, problem: string | null = null) => ({
    statuses: { ...(one ? { 'acme/app#1': one } : {}), ...(two ? { 'acme/app#2': two } : {}) },
    problem,
  });

  it('asks again in a minute while any open PR’s checks run', () => {
    expect(nextAsk(prs, read(open({ checks: 'running' }), { state: 'merged', role: 'own' }))).toBe(60_000);
  });

  it('asks again in five while a PR is open, closed or has no status, or main could not ask', () => {
    expect(nextAsk(prs, read(open(), { state: 'merged', role: 'own' }))).toBe(300_000);
    expect(nextAsk(prs, read({ state: 'closed', role: 'own' }, { state: 'merged', role: 'own' }))).toBe(300_000);
    expect(nextAsk(prs, read(undefined, { state: 'merged', role: 'own' }))).toBe(300_000);
    expect(nextAsk(prs, read({ state: 'merged', role: 'own' }, { state: 'merged', role: 'own' }, 'gh was not found'))).toBe(300_000);
    expect(nextAsk(prs, NO_PR_STATUS)).toBe(300_000);
  });

  it('asks no more once every PR is merged', () => {
    expect(nextAsk(prs, read({ state: 'merged', role: 'own' }, { state: 'merged', role: 'own' }))).toBe('off');
  });
});
