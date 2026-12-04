import { describe, expect, it } from 'vitest';
import { foldsFor, lookFor, picksFor, withLookOf, questionOf, scopeOf, setOnTheirOwn, soundDiffPicks, withFolds, withQuestion, withReadHidden, withRootQuestion, withScope } from '../../../../src/shared/diff/picks';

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

  it('keeps each session’s sound look, drops one whose question is not sound, and keeps only the folds that say folded or open', () => {
    const value = {
      question: 'since',
      looks: {
        a: { question: 'uncommitted', scope: 'session', folds: { changed: { '/r\n': true, '/r\nsrc': 'yes' }, session: 'nope', other: { x: true } } },
        b: { question: 'everything' },
      },
    };
    expect(soundDiffPicks(value)).toEqual({ question: 'since', looks: { a: { question: 'uncommitted', scope: 'session', folds: { changed: { '/r\n': true } } } } });
  });

  it('keeps All files, and the folders opened in it, as a scope of its own', () => {
    const value = { question: 'since', scope: 'all', looks: { a: { question: 'since', scope: 'all', folds: { all: { '/r\nsrc': false } } } } };
    expect(soundDiffPicks(value)).toEqual(value);
  });
});

describe('the scope and the hiding of files only read', () => {
  const picks = { question: 'unpushed' as const, roots: { '/old': 'uncommitted' as const }, scope: 'session' as const, readHidden: true as const };

  it('stay when the panel’s question is picked, or a checkout’s', () => {
    expect(withQuestion(picks, '', 'since')).toEqual({ question: 'since', roots: { '/old': 'uncommitted' }, scope: 'session', readHidden: true });
    expect(withRootQuestion(picks, '/old', null)).toEqual({ question: 'unpushed', scope: 'session', readHidden: true });
  });

  it('are each switched without touching the questions, Changed and the files listed leaving their keys out', () => {
    expect(withScope(picks, '', 'changed')).toEqual({ question: 'unpushed', roots: { '/old': 'uncommitted' }, readHidden: true });
    expect(withScope(picks, '', 'all')).toEqual({ question: 'unpushed', roots: { '/old': 'uncommitted' }, scope: 'all', readHidden: true });
    expect(withReadHidden(picks, '', false)).toEqual({ question: 'unpushed', roots: { '/old': 'uncommitted' }, scope: 'session' });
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

  it('stays as it is when the panel’s question is picked, beside any session', () => {
    expect(withQuestion(picks, 'a', 'unpushed').roots).toEqual({ '/old': 'uncommitted' });
    expect(questionOf(picksFor(withQuestion(picks, 'a', 'unpushed'), 'b'), '/old')).toBe('uncommitted');
  });

  it('is set on its own, and back to the panel’s, the checkouts left out once none is set', () => {
    const set = withRootQuestion({ question: 'since' }, '/fix', 'unpushed');
    expect(set).toEqual({ question: 'since', roots: { '/fix': 'unpushed' } });
    expect(withRootQuestion(withRootQuestion(set, '/old', 'uncommitted'), '/fix', null)).toEqual({ question: 'since', roots: { '/old': 'uncommitted' } });
    expect(withRootQuestion(set, '/fix', null)).toEqual({ question: 'since' });
  });
});

describe('a session’s look', () => {
  const kept = { question: 'unpushed' as const, roots: { '/old': 'since' as const } };

  it('starts from the last pick, with nothing folded, for a session that has none and for no session', () => {
    expect(lookFor(kept, 'a')).toEqual({ question: 'unpushed' });
    expect(lookFor(kept, '')).toEqual({ question: 'unpushed' });
    expect(foldsFor(kept, 'a', 'changed')).toEqual({});
  });

  it('keeps what is picked beside one session for that session, and makes it the last pick another without a look starts from', () => {
    const picked = withScope(withQuestion(kept, 'a', 'uncommitted'), 'a', 'session');
    expect(lookFor(picked, 'a')).toEqual({ question: 'uncommitted', scope: 'session' });
    expect(lookFor(picked, 'b')).toEqual({ question: 'uncommitted', scope: 'session' });
    const other = withQuestion(picked, 'b', 'since');
    expect(lookFor(other, 'a')).toEqual({ question: 'uncommitted', scope: 'session' });
    expect(lookFor(other, 'b')).toEqual({ question: 'since', scope: 'session' });
  });

  it('is what the picks in force answer, each checkout’s own question kept', () => {
    const picks = withQuestion({ ...kept, looks: { b: { question: 'since' } } }, 'a', 'uncommitted');
    const own = withRootQuestion(picks, '/old', 'unpushed');
    expect(questionOf(picksFor(own, 'b'), '/new')).toBe('since');
    expect(questionOf(picksFor(own, 'b'), '/old')).toBe('unpushed');
    expect(questionOf(picksFor(own, 'a'), '/new')).toBe('uncommitted');
  });

  it('once kept as it shows, stays as it is when a pick beside another session changes the last pick', () => {
    const shown = withLookOf(kept, 'a');
    expect(lookFor(withQuestion(shown, 'b', 'since'), 'a')).toEqual({ question: 'unpushed' });
    expect(lookFor(withQuestion(kept, 'b', 'since'), 'a')).toEqual({ question: 'since' });
    expect(withLookOf(kept, '')).toEqual(kept);
  });

  it('keeps the folds per session and per scope, leaves them out of the last pick, and keeps none with no session', () => {
    const folded = withFolds(withQuestion(kept, 'b', 'since'), 'a', 'changed', { '/r\n': false });
    expect(foldsFor(folded, 'a', 'changed')).toEqual({ '/r\n': false });
    expect(foldsFor(folded, 'a', 'session')).toEqual({});
    expect(foldsFor(folded, 'b', 'changed')).toEqual({});
    expect(lookFor(folded, 'c')).toEqual({ question: 'since' });
    expect(withFolds(kept, '', 'changed', { '/r\n': true })).toEqual(kept);
  });
});
