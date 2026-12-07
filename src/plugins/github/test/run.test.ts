import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { HandedRecord } from '../../../shared/plugins/contract';
import { drawnAs, readPlugin, runPlugin, type PluginRead } from '../../../plugin-kit';
import { fakeGhProgram } from './fake-gh';

const DIR = path.resolve(__dirname, '..');
let github: PluginRead;
let pullRequests: PluginRead;
beforeAll(async () => {
  github = await readPlugin(DIR);
  pullRequests = await readPlugin(path.resolve(DIR, '../pull-requests'));
});

/** A `pr-link` record naming PR `n` of acme/app. */
const linked = (n: number): HandedRecord => ({ kind: 'record', record: { type: 'pr-link', prNumber: n, prRepository: 'acme/app', prUrl: `https://github.com/acme/app/pull/${n}` } });

/** Your own open PR with a conflict and two approvals, called "Fix the login". */
const CONFLICTED = {
  state: 'OPEN',
  title: 'Fix the login',
  author: { login: 'jille', name: 'Jille' },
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
const MERGED = { state: 'MERGED', title: 'Old fix', viewerDidAuthor: true, viewerLatestReview: null, viewerLatestReviewRequest: null, mergedAt: '2026-11-30T10:00:00Z' };

/** A run of the plugin over one session linking PRs 7 and 8, GitHub answering from `nodes`, with `options`, in `data`. */
function run(nodes: Record<string, unknown>, options: Record<string, unknown> = {}, data = mkdtempSync(path.join(tmpdir(), 'github-data-'))) {
  const gh = fakeGhProgram(nodes);
  const result = runPlugin(github, DIR, { sessions: { s1: [linked(7), linked(8)] }, options, requires: [pullRequests], data, env: gh.env });
  if ('refused' in result) throw new Error(result.refused);
  return { result, asks: gh.asks, data };
}

describe('the github plugin asking GitHub', () => {
  it('names each PR by its title, and says what is known of it: your role, its state and forge, the lines under it, and when to run again', () => {
    const { result } = run({ 'acme/app#7': CONFLICTED, 'acme/app#8': MERGED });
    expect(result.links.s1.map((link) => link.label)).toEqual(['#7 · Fix the login', '#8 · Old fix']);
    const seven = result.known.pr['github.com/acme/app#7']!;
    expect(seven).toMatchObject({ role: 'own', settled: false, names: ['7', 'acme/app#7'], untold: { state: [] } });
    expect(seven.facts).toEqual({ state: ['open', 'approved', 'conflict'], forge: ['github'] });
    expect(seven.details).toEqual([{ standing: true }, '2 approvals', { text: 'open since', at: '2026-12-01T09:00:00Z' }]);
    expect(result.known.pr['github.com/acme/app#8']).toMatchObject({ settled: true, facts: { state: ['merged'], forge: ['github'] }, details: [{ standing: true, at: '2026-11-30T10:00:00Z' }] });
    expect(result.next).toBe(5 * 60_000);
  });

  it('is drawn by the pull-requests plugin’s rules from what it says: your conflicted PR in red', () => {
    const { result } = run({ 'acme/app#7': CONFLICTED });
    expect(drawnAs(pullRequests, 'pr', result.known.pr['github.com/acme/app#7']!, 'own').tone).toBe('danger');
  });

  it('counts approved only where the repository’s number of approvals is met', () => {
    const { result } = run({ 'acme/app#7': CONFLICTED }, { approvals: [{ repository: 'Acme/App', count: 3 }] });
    const facts = result.known.pr['github.com/acme/app#7']!.facts!;
    expect(facts.state).toEqual(['open', 'review-required', 'conflict']);
  });

  it('does not ask GitHub again about a PR it saw merged, as its data folder keeps', () => {
    const first = run({ 'acme/app#7': CONFLICTED, 'acme/app#8': MERGED });
    const again = run({ 'acme/app#7': CONFLICTED, 'acme/app#8': MERGED }, {}, first.data);
    expect(again.asks().flatMap((asked) => asked.refs)).toEqual(['acme/app#7']);
  });

  it('asks nothing and says nothing of its PRs when asking is switched off, and runs again only when its records change', () => {
    const { result, asks } = run({ 'acme/app#7': CONFLICTED }, { ask: false });
    expect(asks()).toEqual([]);
    expect(result.known).toEqual({ pr: {} });
    expect(result.next).toBe('off');
  });
});
