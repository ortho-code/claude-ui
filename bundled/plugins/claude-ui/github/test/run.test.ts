import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { HandedRecord } from '../../../../../src/shared/plugins/contract';
import { drawnAs, readPlugin, runPlugin, type PluginRead } from '../../../../../src/plugin-kit';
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
    expect(seven.details).toEqual(['acme/app', { standing: true }, '2 approvals', { text: 'open since', at: '2026-12-01T09:00:00Z' }]);
    expect(result.known.pr['github.com/acme/app#8']).toMatchObject({ settled: true, facts: { state: ['merged'], forge: ['github'] }, details: ['acme/app', { standing: true, at: '2026-11-30T10:00:00Z' }] });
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

  it('names the PR a session created once GitHub has it, and looks again in five minutes until then', () => {
    const at = new Date().toISOString();
    const created: HandedRecord = { kind: 'tool', tool: 'Bash', id: 't1', at, input: { command: 'gh pr create --web --repo acme/app --head me:fix' } };
    const data = mkdtempSync(path.join(tmpdir(), 'github-data-'));
    const first = runPlugin(github, DIR, { sessions: { s1: [created] }, requires: [pullRequests], data, env: fakeGhProgram({}).env });
    if ('refused' in first) throw new Error(first.refused);
    expect(first.links).toEqual({ s1: [] });
    expect(first.next).toBe(5 * 60_000);
    const made = [{ url: 'https://github.com/acme/app/pull/9', createdAt: at, headRepositoryOwner: { login: 'me' } }];
    const gh = fakeGhProgram({ 'acme/app@fix': made, 'acme/app#9': MERGED });
    const again = runPlugin(github, DIR, { sessions: { s1: [created] }, requires: [pullRequests], data, env: gh.env });
    if ('refused' in again) throw new Error(again.refused);
    expect(again.links.s1.map((link) => link.label)).toEqual(['#9 · Old fix']);
    expect(again.next).toBe('off');
  });

  it('keeps the PR a session created once found, when the session runs the same create again later', () => {
    const create = (id: string, at: string): HandedRecord => ({ kind: 'tool', tool: 'Bash', id, at, input: { command: 'gh pr create --web --repo acme/app --head me:fix' } });
    const firstAt = new Date(Date.now() - 10 * 60_000).toISOString();
    const first = create('t1', firstAt);
    const retried = create('t2', new Date(Date.now() - 2 * 60_000).toISOString());
    const made = [{ url: 'https://github.com/acme/app/pull/9', createdAt: firstAt, headRepositoryOwner: { login: 'me' } }];
    const data = mkdtempSync(path.join(tmpdir(), 'github-data-'));
    const nodes = { 'acme/app@fix': made, 'acme/app#9': MERGED };
    runPlugin(github, DIR, { sessions: { s1: [first] }, requires: [pullRequests], data, env: fakeGhProgram(nodes).env });
    const again = runPlugin(github, DIR, { sessions: { s1: [first, retried] }, requires: [pullRequests], data, env: fakeGhProgram(nodes).env });
    if ('refused' in again) throw new Error(again.refused);
    expect(again.links.s1.map((link) => link.label)).toEqual(['#9 · Old fix']);
  });

  it('does not look again for what GitHub said is no PR, as its data folder keeps', () => {
    const commented: HandedRecord = { kind: 'tool', tool: 'Bash', id: 't1', at: new Date().toISOString(), input: { command: 'gh issue comment 3 --repo acme/app --body hi' } };
    const data = mkdtempSync(path.join(tmpdir(), 'github-data-'));
    const issue = fakeGhProgram({ 'acme/app#3': { __typename: 'Issue' } });
    runPlugin(github, DIR, { sessions: { s1: [commented] }, requires: [pullRequests], data, env: issue.env });
    expect(issue.asks()).toHaveLength(1);
    const again = fakeGhProgram({ 'acme/app#3': { __typename: 'Issue' } });
    runPlugin(github, DIR, { sessions: { s1: [commented] }, requires: [pullRequests], data, env: again.env });
    expect(again.asks()).toEqual([]);
  });

  it('asks nothing and knows only the names of its PRs when asking is switched off, says so, and runs again only when its records change', () => {
    const { result, asks } = run({ 'acme/app#7': CONFLICTED }, { ask: false });
    expect(asks()).toEqual([]);
    expect(result.known).toEqual({ pr: { 'github.com/acme/app#7': { names: ['7', 'acme/app#7'] }, 'github.com/acme/app#8': { names: ['8', 'acme/app#8'] } } });
    expect(result.problem).toBe('Asking GitHub is switched off in Settings › Plugins');
    expect(result.next).toBe('off');
  });

  it('keeps naming each PR by the title GitHub last gave once asking is switched off, and by its number where it gave none', () => {
    const first = run({ 'acme/app#7': CONFLICTED });
    const off = run({}, { ask: false }, first.data);
    expect(off.result.links.s1.map((link) => link.label)).toEqual(['#7 · Fix the login', '#8']);
  });
});
