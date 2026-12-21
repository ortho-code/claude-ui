import { describe, it, expect } from 'vitest';

import { hasTerm, withoutTerm, withoutTerms, withTerms } from '../../../../src/shared/query/edit';
import { coreFields } from '../../../../src/shared/query/fields';
import { TICKET, ticketsNeedsYou } from '../../../tickets';

const vocabulary = coreFields(ticketsNeedsYou()).fields;

describe('hasTerm', () => {
  it('holds for a term in every part, without regard to capitals or the order of its values', () => {
    expect(hasTerm('fix is:worktree', 'is:worktree', vocabulary)).toBe(true);
    expect(hasTerm('a IS:Worktree OR b is:worktree', 'is:worktree', vocabulary)).toBe(true);
    expect(hasTerm(`${TICKET}.state:dropped,done`, `${TICKET}.state:done,dropped`, vocabulary)).toBe(true);
  });

  it('does not hold for a term in only some parts, its negation, an empty query or one that does not read', () => {
    expect(hasTerm('a is:worktree OR b', 'is:worktree', vocabulary)).toBe(false);
    expect(hasTerm('-is:worktree', 'is:worktree', vocabulary)).toBe(false);
    expect(hasTerm('', 'is:worktree', vocabulary)).toBe(false);
    expect(hasTerm('is:worktree is:pin', 'is:worktree', vocabulary)).toBe(false);
  });
});

describe('withTerms', () => {
  it('writes a term into an empty query, and after the terms of a query of one part, as typed', () => {
    expect(withTerms('', ['is:worktree'], vocabulary)).toBe('is:worktree');
    expect(withTerms('Fix  "the login"', ['is:worktree'], vocabulary)).toBe('Fix "the login" is:worktree');
  });

  it('ANDs a term with all of an OR by adding it to every part, never twice to one', () => {
    expect(withTerms('a OR b is:worktree', ['is:worktree'], vocabulary)).toBe('a is:worktree OR b is:worktree');
  });

  it('puts the terms at the end of a query that does not read', () => {
    expect(withTerms('is:pin', [`has:${TICKET}`], vocabulary)).toBe(`is:pin has:${TICKET}`);
  });
});

describe('withoutTerm and withoutTerms', () => {
  it('takes a term out of every part', () => {
    expect(withoutTerm('a is:worktree OR b is:worktree', 'is:worktree', vocabulary)).toBe('a OR b');
  });

  it('empties the query when a part is left with no terms, since that part meets every session', () => {
    expect(withoutTerm('is:worktree OR b is:worktree', 'is:worktree', vocabulary)).toBe('');
  });

  it('takes out the terms picked, here the dates, keeping the rest as typed', () => {
    expect(withoutTerms('fix active:>=today-7d -active:today', (term) => term.field === 'active' && !term.negated, vocabulary)).toBe('fix -active:today');
  });

  it('leaves a query that does not read as it is', () => {
    expect(withoutTerm('is:worktree is:pin', 'is:worktree', vocabulary)).toBe('is:worktree is:pin');
  });
});
