import { describe, expect, it } from 'vitest';
import { detailLines, markOf, NO_VERDICT, rollUpTone, standingOf, type Verdict } from '../../../../src/renderer/links/standing';
import { firesForRole, prVerdict } from '../../../../src/renderer/status/pr-status';
import type { Link } from '../../../../src/shared/links/link';
import type { KnownLink, StandingRule } from '../../../../src/shared/plugins/contract';
import type { PrRole, PrStatus } from '../../../../src/shared/types';
import { bundledNeedsYou } from '../../../renderer/support/needs-you';
import { kindManifest } from '../../../plugins';
import { session } from '../../renderer/fixtures';

/** The needs-you types as shipped, whose roles say whose turn a state is. */
const REGISTRY = bundledNeedsYou();

describe('rollUpTone', () => {
  it('takes whatever most needs a person, a link yours to look at again after one ready to merge', () => {
    expect(rollUpTone(['muted', 'normal', 'again', 'positive', 'attention', 'danger'])).toBe('danger');
    expect(rollUpTone(['muted', 'normal', 'again', 'positive', 'attention'])).toBe('attention');
    expect(rollUpTone(['muted', 'normal', 'again', 'positive'])).toBe('positive');
    expect(rollUpTone(['muted', 'normal', 'again'])).toBe('again');
    expect(rollUpTone(['muted', 'normal'])).toBe('normal');
  });

  it('is muted when every link is', () => {
    expect(rollUpTone(['muted', 'muted'])).toBe('muted');
  });

  it('is normal for none', () => {
    expect(rollUpTone([])).toBe('normal');
  });
});

/** A PR kind as a plugin would declare it: its states, its roles, the rules that colour it, and who it waits on. */
const STATES = ['open', 'draft', 'merged', 'closed', 'changes-requested', 'approved', 'review-required', 'checks-failed', 'checks-running', 'conflict', 'new-commits', 'review-asked'];
const rule = (when: string, words: string, counted: string, tone: StandingRule['tone'], type: string | null = null): StandingRule => ({ when, words, counted, tone, type });
const pr = kindManifest('pr', {
  roles: ['own', 'reviewing', 'other'].map((value) => ({ value, words: value })),
  fields: [{ name: 'state', words: 'its state', values: STATES.map((value) => ({ value, words: value, tokens: false })) }],
  standing: [
    rule('pr.state:merged', 'merged', 'merged', 'muted'),
    rule('pr.state:closed', 'closed', 'closed', 'muted'),
    rule('pr.state:checks-failed', 'checks failed', 'with failing checks', 'danger', 'pr.checks-failed'),
    rule('pr.state:conflict', 'merge conflict', 'with a merge conflict', 'danger', 'pr.conflict'),
    rule('pr.state:changes-requested', 'changes requested', 'with changes requested', 'attention', 'pr.changes-requested'),
    rule('pr.state:draft', 'draft', 'in draft', 'normal'),
    rule('pr.state:checks-running', 'checks running', 'with checks running', 'normal'),
    rule('pr.state:review-required', 'review required', 'awaiting review', 'normal'),
    rule('pr.state:approved -pr.state:conflict -pr.state:draft -pr.state:checks-running -pr.state:checks-failed', 'approved', 'approved', 'positive', 'pr.approved'),
    rule('pr.state:approved', 'approved', 'approved', 'normal'),
    rule('pr.state:new-commits', 'new commits since your review', 'with new commits since your review', 'again', 'pr.new-commits'),
    rule('pr.state:review-asked', 'your review asked', 'with your review asked', 'again', 'pr.review-requested'),
    rule('pr.state:open', 'open', 'open', 'normal'),
  ],
  waitsOn: { own: 'the reviewers', reviewing: 'the author', other: 'the author' },
});

/** What a forge would print of a PR in `status`: its states, `review-required` among them, and those it cannot tell. */
function knownOf(status: PrStatus, required: number | null): KnownLink {
  if (status.state !== 'open') return { role: status.role, facts: { state: [status.state] } };
  const approved = status.review === 'approved' && (required === null || (status.approvals ?? 0) >= required);
  const holds: [string, boolean][] = [
    ['open', true],
    ['draft', status.draft],
    ['changes-requested', status.review === 'changes-requested'],
    ['approved', approved],
    ['review-required', status.review === 'review-required' || (status.review === 'approved' && !approved)],
    ['checks-failed', status.checks === 'failed'],
    ['checks-running', status.checks === 'running'],
    ['conflict', status.conflict === true],
    ['new-commits', status.newCommits === true],
    ['review-asked', status.reviewAsked === true],
  ];
  const untold = [...(status.conflict === null ? ['conflict'] : []), ...(status.newCommits === null ? ['new-commits'] : []), ...(status.reviewAsked === null ? ['review-asked'] : [])];
  return { role: status.role, facts: { state: holds.filter(([, held]) => held).map(([state]) => state) }, untold: { state: untold } };
}

const link = (role: PrRole | null): Link => ({ kind: 'pr', key: 'acme/app#7', label: '#7', details: [], muted: false, opens: { url: 'https://x/7' }, role, state: null });

/** A PR's verdict by the declared standing, over what a forge would print of `status`, in the PR verdict's fields. */
function byStanding(status: PrStatus | null, required: number | null): Omit<Verdict, 'counted'> {
  const known = status === null ? undefined : knownOf(status, required);
  const { tone, words, look, waitsOn } = standingOf(pr).verdict(session({ id: 's' }), link(status?.role ?? null), { known: () => known }, REGISTRY);
  return { tone, words, look, waitsOn };
}

/** Every status a PR can be in: each open combination of its fields, for each role and none, and merged and closed. */
function everyStatus(): PrStatus[] {
  const statuses: PrStatus[] = [];
  for (const role of ['own', 'reviewing', 'other', null] as const) {
    statuses.push({ state: 'merged', role }, { state: 'closed', role });
    for (const draft of [false, true])
      for (const review of ['approved', 'changes-requested', 'review-required', null] as const)
        for (const checks of ['passed', 'failed', 'running', null] as const)
          for (const conflict of [false, true, null])
            for (const approvals of [null, 0, 1, 2])
              for (const newCommits of [false, true, null])
                for (const reviewAsked of [false, true, null]) statuses.push({ state: 'open', role, draft, review, checks, conflict, approvals, newCommits, reviewAsked, changesRequested: [] });
  }
  return statuses;
}

describe('a standing declared as rules', () => {
  it('colours every status a PR can be in as the PR verdict does, with no number of approvals required and with two', () => {
    const differ: string[] = [];
    for (const required of [null, 2])
      for (const status of [null, ...everyStatus()]) {
        const today = prVerdict(status, required, firesForRole(REGISTRY, status?.role ?? null));
        if (JSON.stringify(byStanding(status, required)) !== JSON.stringify(today)) differ.push(JSON.stringify({ required, status }));
      }
    expect(differ).toEqual([]);
  });

  it('knows nothing of a link its plugin says nothing of, which sets no colour', () => {
    expect(standingOf(pr).verdict(session({ id: 's' }), link('own'), { known: () => undefined }, REGISTRY)).toEqual(NO_VERDICT);
  });
});

describe('markOf', () => {
  it('rolls links up to the strongest ink and counts those that set it by how each is counted', () => {
    const danger = (counted: string): Pick<Verdict, 'tone' | 'look' | 'counted'> => ({ tone: 'danger', look: null, counted });
    expect(markOf([danger('with failing checks'), danger('with failing checks'), danger('with a merge conflict'), { tone: 'positive', look: null, counted: 'approved' }])).toEqual({ tone: 'danger', look: null, says: '2 with failing checks, 1 with a merge conflict' });
  });

  it('takes the look of the first link inked again, and says nothing where none of them is counted', () => {
    expect(markOf([{ tone: 'again', look: 'pr.new-commits', counted: null }])).toEqual({ tone: 'again', look: 'pr.new-commits', says: null });
  });
});

describe('detailLines', () => {
  const moment = (at: number): string => `at ${new Date(at).toISOString().slice(0, 10)}`;
  const verdict: Verdict = { tone: 'normal', words: 'review required', look: null, waitsOn: 'the reviewers', counted: null };

  it('writes a moment after its text, and puts the standing’s words and who the link waits on in its place', () => {
    expect(detailLines(['acme/app', { standing: true }, { text: 'open since', at: '2026-11-10T08:30:00Z' }], verdict, moment)).toEqual(['acme/app', 'review required', 'waiting on the reviewers', 'open since at 2026-11-10']);
  });

  it('writes the standing’s moment after its words, and leaves its place out while nothing is known', () => {
    expect(detailLines([{ standing: true, at: '2026-09-29T14:02:00Z' }], { ...verdict, words: 'merged', waitsOn: null }, moment)).toEqual(['merged at 2026-09-29']);
    expect(detailLines(['acme/app', { standing: true }], NO_VERDICT, moment)).toEqual(['acme/app']);
  });
});
