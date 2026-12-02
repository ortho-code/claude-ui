import { describe, expect, it } from 'vitest';
import { questionOf, scopeOf, setOnTheirOwn, soundDiffPicks, withQuestion, withReadHidden, withRootQuestion, withScope } from '../../../../src/shared/diff/picks';

describe('soundDiffPicks', () => {
  it('keeps the sound questions of single checkouts and drops the rest', () => {
    expect(soundDiffPicks({ question: 'since', roots: { '/a': 'uncommitted', '/b': 'everything', '/c': 7 } })).toEqual({ question: 'since', roots: { '/a': 'uncommitted' } });
  });

  it('leaves the checkouts out when none has a sound question of its own', () => {
    expect(soundDiffPicks({ question: 'unpushed', roots: { '/b': 'everything' } })).toEqual({ question: 'unpushed' });
    expect(soundDiffPicks({ question: 'unpushed', roots: 'nope' })).toEqual({ question: 'unpushed' });
  });

  it('drops the picks whole when the panel’s question is not sound, whatever its checkouts say', () => {
    expect(soundDiffPicks({ question: 'nope', roots: { '/a': 'since' } })).toBeNull();
  });

  it('keeps This session and the hiding of files only read, and leaves out a scope or a hiding that is not sound', () => {
    expect(soundDiffPicks({ question: 'since', scope: 'session', readHidden: true })).toEqual({ question: 'since', scope: 'session', readHidden: true });
    expect(soundDiffPicks({ question: 'since', scope: 'everything', readHidden: 'yes' })).toEqual({ question: 'since' });
  });
});

describe('the scope and the hiding of files only read', () => {
  const picks = { question: 'unpushed' as const, roots: { '/old': 'uncommitted' as const }, scope: 'session' as const, readHidden: true as const };

  it('stay when a question is picked for every checkout, or for one', () => {
    expect(withQuestion(picks, 'since')).toEqual({ question: 'since', scope: 'session', readHidden: true });
    expect(withRootQuestion(picks, '/old', null)).toEqual({ question: 'unpushed', scope: 'session', readHidden: true });
  });

  it('are each switched without touching the questions, Changed and the files listed leaving their keys out', () => {
    expect(withScope(picks, 'changed')).toEqual({ question: 'unpushed', roots: { '/old': 'uncommitted' }, readHidden: true });
    expect(withReadHidden(picks, false)).toEqual({ question: 'unpushed', roots: { '/old': 'uncommitted' }, scope: 'session' });
    expect(scopeOf({ question: 'since' })).toBe('changed');
  });
});

describe('a checkout’s question', () => {
  const picks = { question: 'since' as const, roots: { '/old': 'uncommitted' as const } };

  it('is its own where it is set to one, and the panel’s otherwise', () => {
    expect(questionOf(picks, '/old')).toBe('uncommitted');
    expect(questionOf(picks, '/fix')).toBe('since');
  });

  it('is set on its own only for the checkouts asked about that have one, the panel’s own question included', () => {
    expect(setOnTheirOwn(picks, ['/fix', '/old'])).toEqual(['/old']);
    expect(setOnTheirOwn(picks, ['/fix'])).toEqual([]);
    expect(setOnTheirOwn({ question: 'since', roots: { '/fix': 'since' } }, ['/fix'])).toEqual(['/fix']);
  });

  it('is set on its own, and back to the panel’s, the checkouts left out once none is set', () => {
    const set = withRootQuestion({ question: 'since' }, '/fix', 'unpushed');
    expect(set).toEqual({ question: 'since', roots: { '/fix': 'unpushed' } });
    expect(withRootQuestion(withRootQuestion(set, '/old', 'uncommitted'), '/fix', null)).toEqual({ question: 'since', roots: { '/old': 'uncommitted' } });
    expect(withRootQuestion(set, '/fix', null)).toEqual({ question: 'since' });
  });
});
