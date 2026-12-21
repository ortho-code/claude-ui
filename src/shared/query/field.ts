import type { SessionSummary } from '../types';
import type { QueryFacts } from './facts';
import type { Comparison } from './moment';
import type { FieldSyntax, Formerly, OutOfForce } from './parse';

/** One value a word field lists, with what it means in the help card's words. */
export interface FieldValue {
  value: string;
  words: string;
}

/** A field a query can name: how it reads, what it means, and whether a session holds one of its values. */
export interface Field extends FieldSyntax {
  name: string;
  /** What the field asks, one line for the help card. */
  words: string;
  values?: readonly FieldValue[];
  holds(session: SessionSummary, value: string, comparison: Comparison, facts: QueryFacts): boolean;
  /** The kinds of link whose state a term of this value reads, which can be unknown, off or not asked yet; none when left out. */
  readsStateOf?(value: string): readonly string[];
  /** What tells one time a session holds this value from the next while it goes on holding it, such as the reviews asking for changes; null where not known, none when left out. */
  tokensOf?(session: SessionSummary, value: string, facts: QueryFacts): readonly string[] | null;
  /** Whether a session's holding this value can be told now, as `holds` answers false where it cannot; known when left out. */
  knowsOf?(session: SessionSummary, value: string, facts: QueryFacts): boolean;
}

/** A text of a session that free words search: each word must be in one text of one source. */
export interface WordSource {
  id: string;
  texts(session: SessionSummary, facts: QueryFacts): readonly string[];
  /** Whether a word matches one of its texts, without regard to capitals; anywhere in it when left out. */
  matches?(text: string, word: string): boolean;
}

/** Every field by its name in lower case, which is also what the parser reads, and every text free words search. */
export interface FieldRegistry {
  fields: ReadonlyMap<string, Field>;
  words: readonly WordSource[];
  /** The plugins' fields and word values by the bare names they had before names were full, which a problem with a bare one names (`parseQuery`). */
  formerly: Formerly;
  /** The plugins not in force, whose names a query holds of no session rather than as a problem (`parseQuery`). */
  out: OutOfForce;
}

/** One value of a word field: what it means, and whether a session holds it. */
export interface WordValue {
  words: string;
  holds(session: SessionSummary, facts: QueryFacts): boolean;
  /** The kinds of link whose state it reads (`Field.readsStateOf`). */
  readsStateOf?(): readonly string[];
  /** What tells one time it holds from the next (`Field.tokensOf`). */
  tokens?(session: SessionSummary, facts: QueryFacts): readonly string[] | null;
  /** Whether it can be told now (`Field.knowsOf`). */
  knows?(session: SessionSummary, facts: QueryFacts): boolean;
}

/** A field of listed words, each with its own test; a value it does not list holds for no session. */
export function wordField(name: string, words: string, table: Readonly<Record<string, WordValue>>): Field {
  return {
    name,
    words,
    kind: 'word',
    values: Object.entries(table).map(([value, each]) => ({ value, words: each.words })),
    holds: (session, value, _comparison, facts) => table[value.toLowerCase()]?.holds(session, facts) ?? false,
    readsStateOf: (value) => table[value.toLowerCase()]?.readsStateOf?.() ?? [],
    tokensOf: (session, value, facts) => {
      const each = table[value.toLowerCase()];
      return each?.tokens === undefined ? [] : each.tokens(session, facts);
    },
    knowsOf: (session, value, facts) => {
      const each = table[value.toLowerCase()];
      return each?.knows === undefined ? true : each.knows(session, facts);
    },
  };
}
