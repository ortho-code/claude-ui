import { describe, expect, it } from 'vitest';
import { githubReading, prStatusNote } from '../../../../src/kinds/github/window';
import { ago } from '../../shared/query/facts';
import { session } from '../../renderer/fixtures';
import { githubView } from './note';

const pr = (repository: string, number: number) => ({ repository, number, url: `https://github.com/${repository}/pull/${number}` });

describe('prStatusNote', () => {
  const offered = [session({ id: 'a', title: 'a', lastActivity: ago(40), prs: [pr('acme/app', 1)] })];
  it('says why it cannot answer: PR status off, a failed ask, or no answer yet; and nothing while it can, or while nothing links a PR', () => {
    expect(prStatusNote(offered, githubView(false))).toBe("PR status is off in Settings, so what GitHub says of these sessions' PRs is not known.");
    expect(prStatusNote(offered, githubView(true, { statuses: {}, problem: 'gh is missing' }))).toBe('GitHub could not be asked: gh is missing');
    expect(prStatusNote(offered, githubView(true))).toBe('Asking GitHub…');
    expect(prStatusNote(offered, githubView(true, { statuses: { 'acme/app#1': { state: 'merged', role: 'own' } }, problem: null }))).toBeNull();
    expect(prStatusNote([session({ id: 'b', title: 'b', lastActivity: ago(40) })], githubView(false))).toBeNull();
  });
});

describe('githubReading', () => {
  it('reads each PR as a link by its key, named with its repository where the session spans two, settled once merged or closed, and with no state before GitHub answers', () => {
    const linked = session({ id: 'a', prs: [pr('Acme/App', 1), pr('other/lib', 2), pr('acme/app', 3)] });
    const view = { ...githubView(true, { statuses: { 'acme/app#1': { state: 'merged', role: 'own' }, 'other/lib#2': { state: 'open', role: 'reviewing', draft: false, review: 'review-required', checks: 'passed', conflict: false, approvals: 0, newCommits: false, reviewAsked: false, changesRequested: [] } }, problem: null }), prNames: new Map([['acme/app#1', { title: 'Tick' }]]) };
    expect(githubReading.read(linked, view).map(({ key, label, role, state }) => ({ key, label, role, state }))).toEqual([
      { key: 'acme/app#1', label: 'Acme/App#1 · Tick', role: 'own', state: { settled: true } },
      { key: 'other/lib#2', label: 'other/lib#2', role: 'reviewing', state: { settled: false } },
      { key: 'acme/app#3', label: 'acme/app#3', role: null, state: null },
    ]);
  });
});
