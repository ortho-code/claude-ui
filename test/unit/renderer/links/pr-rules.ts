import type { KindManifest, StandingRule } from '../../../../src/shared/plugins/contract';
import { kindManifest } from '../../../plugins';

/** The states a PR can be in, as rules read them. */
const STATES = ['open', 'draft', 'merged', 'closed', 'changes-requested', 'approved', 'review-required', 'checks-failed', 'checks-running', 'conflict', 'new-commits', 'review-asked'];

const rule = (when: string, words: string, counted: string, tone: StandingRule['tone'], type: string | null = null): StandingRule => ({ when, words, counted, tone, type });

/** A PR kind as a plugin would declare it: its states, its roles, the rules that colour it, and who it waits on; the rules that give a PR the colour the app's own PR code gives it. */
export const PR_AS_RULES: KindManifest = kindManifest('pr', {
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
