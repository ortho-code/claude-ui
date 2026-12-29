import { describe, it, expect } from 'vitest';
import { endLabel, folderOf, runFailed, PANEL_NEXT, runContext, whereOf } from '../../../../src/renderer/panels/run';
import { newSession } from '../../../../src/renderer/dialogs/new-session';
import type { SessionSummary } from '../../../../src/shared/types';
import type { SessionRun } from '../../../../src/renderer/state/app';

describe('whereOf', () => {
  /** The view with one tab on show, holding `session`. */
  const showing = (session: SessionSummary, picked = ''): Parameters<typeof whereOf>[0] => ({ activeProject: '/repo', onShow: 't', sessionRuns: [{ token: 't', session } as SessionRun], picks: new Map(picked ? [[session.id, picked]] : []) });
  const listing = (...roots: string[]): Pick<SessionSummary, 'checkouts'> => ({ checkouts: roots.map((root) => ({ root, at: '2026-10-26T10:00:00.000Z', gone: false, own: false })) });
  const at = (over: Partial<SessionSummary>): SessionSummary => newSession('s1', { cwd: '/repo', repoRoot: '/repo', ...over });

  it('puts the panels where the session works, naming the worktree by its folder', () => {
    expect(whereOf(showing(at({ workCwd: '/repo/.claude/worktrees/fix' }))).tab).toEqual({ cwd: '/repo/.claude/worktrees/fix', repoRoot: '/repo', id: 's1', worktree: 'fix', picked: false });
  });

  it('names no worktree when a session in one works in the main checkout', () => {
    expect(whereOf(showing(at({ cwd: '/repo/.claude/worktrees/fix', worktree: 'fix', workCwd: '/repo' }))).tab).toEqual({ cwd: '/repo', repoRoot: '/repo', id: 's1', worktree: '', picked: false });
  });

  it('puts the panels where the session runs while it works there, naming its worktree as the session does', () => {
    expect(whereOf(showing(at({ cwd: '/repo/.claude/worktrees/fix', worktree: 'fix' }))).tab).toEqual({ cwd: '/repo/.claude/worktrees/fix', repoRoot: '/repo', id: 's1', worktree: 'fix', picked: false });
    expect(whereOf(showing(at({}))).tab).toEqual({ cwd: '/repo', repoRoot: '/repo', id: 's1', worktree: '', picked: false });
  });

  it('puts the panels in the checkout picked for the session, wherever it works, naming it and saying it was picked', () => {
    const working = at({ workCwd: '/repo/.claude/worktrees/fix', ...listing('/repo/.claude/worktrees/fix', '/repo/.claude/worktrees/other') });
    expect(whereOf(showing(working, '/repo/.claude/worktrees/other')).tab).toEqual({ cwd: '/repo/.claude/worktrees/other', repoRoot: '/repo', id: 's1', worktree: 'other', picked: true });
    expect(whereOf(showing(at({ cwd: '/repo/.claude/worktrees/fix', worktree: 'fix', ...listing('/repo', '/repo/.claude/worktrees/fix') }), '/repo')).tab).toEqual({ cwd: '/repo', repoRoot: '/repo', id: 's1', worktree: '', picked: true });
  });

  it('follows the session while the checkout picked is gone or no longer in its list', () => {
    const gone = at({ workCwd: '/repo/.claude/worktrees/fix', checkouts: [{ root: '/repo/.claude/worktrees/other', at: '2026-10-26T10:00:00.000Z', gone: true, own: false }] });
    expect(whereOf(showing(gone, '/repo/.claude/worktrees/other')).tab).toEqual({ cwd: '/repo/.claude/worktrees/fix', repoRoot: '/repo', id: 's1', worktree: 'fix', picked: false });
    expect(whereOf(showing(at({ workCwd: '/repo/.claude/worktrees/fix' }), '/repo/.claude/worktrees/other')).tab).toEqual({ cwd: '/repo/.claude/worktrees/fix', repoRoot: '/repo', id: 's1', worktree: 'fix', picked: false });
  });
});

describe('folderOf', () => {
  const inWorktree = { tab: { cwd: '/repo/.claude/worktrees/fix', repoRoot: '/repo', id: 's1', worktree: 'fix', picked: false }, project: '/repo' };
  const inMain = { tab: { cwd: '/repo', repoRoot: '/repo', id: 's1', worktree: '', picked: false }, project: '/repo' };
  const context = { projectRoot: '/repo', cwd: '/repo/.claude/worktrees/fix', sessionId: 's1' };

  it('names the worktree the tab puts the panel in, with the whole path its run goes to and the session it is that of', () => {
    expect(folderOf({ kind: 'context' }, inWorktree, context, '/repo/.claude/worktrees/fix')).toEqual({ name: 'fix', worktree: true, path: '/repo/.claude/worktrees/fix', picked: false, session: 's1' });
  });

  it('says the checkout was picked for the session on show', () => {
    expect(folderOf({ kind: 'context' }, { ...inWorktree, tab: { ...inWorktree.tab, picked: true } }, context, '/repo/.claude/worktrees/fix')).toEqual({ name: 'fix', worktree: true, path: '/repo/.claude/worktrees/fix', picked: true, session: 's1' });
  });

  it('names the main checkout by the project’s folder, with a tab in it and with only the project chosen, which has no session', () => {
    const main = { name: 'repo', worktree: false, path: '/repo', picked: false };
    expect(folderOf({ kind: 'context' }, inMain, { ...context, cwd: '/repo' }, '/repo')).toEqual({ ...main, session: 's1' });
    expect(folderOf({ kind: 'context' }, { tab: null, project: '/repo' }, { projectRoot: '/repo', cwd: '/repo', sessionId: '' }, '/repo')).toEqual({ ...main, session: null });
  });

  it('names the checkout for a relative cwd, with the subfolder in the path, and nothing for a fixed one', () => {
    expect(folderOf({ kind: 'under', value: 'packages/api' }, inWorktree, context, '/repo/.claude/worktrees/fix/packages/api')).toEqual({ name: 'fix', worktree: true, path: '/repo/.claude/worktrees/fix/packages/api', picked: false, session: 's1' });
    expect(folderOf({ kind: 'fixed', value: '/srv/app' }, inWorktree, context, '/srv/app')).toBeNull();
  });
});

describe('runContext', () => {
  it('hands on the selection with the folder the panel actually runs in, so CLAUDE_UI_CWD tells the truth', () => {
    expect(runContext({ projectRoot: '/repo', cwd: '/repo', sessionId: 's1' }, '/home/u/fixed')).toEqual({ projectRoot: '/repo', cwd: '/home/u/fixed', sessionId: 's1' });
  });

  it('gives a fixed panel with nothing selected empty project and session variables', () => {
    expect(runContext(null, '/home/u/fixed')).toEqual({ projectRoot: '', cwd: '/home/u/fixed', sessionId: '' });
  });

  it("hands what belongs to a project of its own that project, and the selection's session only where the session is in it", () => {
    const selection = { projectRoot: '/a', cwd: '/a/sub', sessionId: 's1' };
    expect(runContext(selection, '/b', '/b')).toEqual({ projectRoot: '/b', cwd: '/b', sessionId: '' });
    expect(runContext(selection, '/a/x', '/a')).toEqual({ projectRoot: '/a', cwd: '/a/x', sessionId: 's1' });
    expect(runContext(null, '/b', '/b')).toEqual({ projectRoot: '/b', cwd: '/b', sessionId: '' });
    expect(runContext(selection, '/a/x', null)).toEqual({ projectRoot: '/a', cwd: '/a/x', sessionId: 's1' });
  });
});

describe('endLabel', () => {
  it('says nothing about a run that ended well', () => {
    expect(endLabel({ kind: 'exit', code: 0, signal: null })).toBe('');
  });

  it('names the exit code, the signal, or the failure to start', () => {
    expect(endLabel({ kind: 'exit', code: 3, signal: null })).toBe('exit 3');
    expect(endLabel({ kind: 'exit', code: null, signal: 'SIGSEGV' })).toBe('killed by SIGSEGV');
    expect(endLabel({ kind: 'exit', code: null, signal: null, error: '/gone is not there' })).toBe('/gone is not there');
  });

  it('says why the app stopped a run', () => {
    expect(endLabel({ kind: 'stopped', reason: 'timeout' })).toBe('stopped after 30 s');
    expect(endLabel({ kind: 'stopped', reason: 'truncated' })).toBe('output cut at 1 MB');
    expect(endLabel({ kind: 'truncated' })).toBe('output cut at 1 MB');
  });

  it('says nothing about a stop the app asked for itself, as runFailed marks none', () => {
    for (const reason of ['rerun', 'request', 'quit'] as const) expect(endLabel({ kind: 'stopped', reason })).toBe('');
  });
});

describe('runFailed', () => {
  it('marks a non-zero exit, a signal and a failure to start', () => {
    expect(runFailed({ kind: 'exit', code: 3, signal: null })).toBe(true);
    expect(runFailed({ kind: 'exit', code: null, signal: 'SIGSEGV' })).toBe(true);
    expect(runFailed({ kind: 'exit', code: null, signal: null, error: '/gone is not there' })).toBe(true);
  });

  it('marks the timeout and the output cap', () => {
    expect(runFailed({ kind: 'stopped', reason: 'timeout' })).toBe(true);
    expect(runFailed({ kind: 'stopped', reason: 'truncated' })).toBe(true);
    expect(runFailed({ kind: 'truncated' })).toBe(true);
  });

  it('says nothing about a run that ended well, or one the app stopped itself', () => {
    expect(runFailed({ kind: 'exit', code: 0, signal: null })).toBe(false);
    expect(runFailed({ kind: 'stopped', reason: 'rerun' })).toBe(false);
    expect(runFailed({ kind: 'stopped', reason: 'request' })).toBe(false);
    expect(runFailed({ kind: 'stopped', reason: 'quit' })).toBe(false);
    expect(runFailed({ kind: 'output', text: 'x' })).toBe(false);
  });
});

describe('PANEL_NEXT', () => {
  it('holds a panel’s next to the bounds its interval has', () => {
    expect(PANEL_NEXT).toEqual({ atLeast: 10_000, atMost: 24 * 3_600_000 });
  });
});
