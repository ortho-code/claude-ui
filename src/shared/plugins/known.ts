import type { FactValue, KnownLink } from './contract';

/**
 * What a plugin's kind of link knows of its links, as the process answering a query gives it (`QueryFacts.kindFacts`): what its plugin last printed of each key, and why it cannot tell now.
 * While `problem` is set nothing is known of any link, as a service that could not be asked tells nothing.
 */
export interface KnownOfKind {
  known(key: string): KnownLink | undefined;
  problem: string | null;
}

export const NOTHING_KNOWN: KnownOfKind = { known: () => undefined, problem: null };

/** What is known of `key` now: nothing while its plugin cannot tell. */
export const knownNow = (of: KnownOfKind, key: string): KnownLink | undefined => (of.problem === null ? of.known(key) : undefined);

const valueOf = (fact: FactValue): string => (typeof fact === 'string' ? fact : fact.value);

/** The values of `field` a link is known to hold. */
export function factValues(known: KnownLink | undefined, field: string): string[] {
  return (known?.facts?.[field] ?? []).map(valueOf);
}

/** The tokens a link holds `value` of `field` with: none where it does not hold it or printed it bare, null where its plugin could not say them. */
export function factTokens(known: KnownLink | undefined, field: string, value: string): readonly string[] | null {
  const fact = (known?.facts?.[field] ?? []).find((each) => valueOf(each) === value);
  return fact === undefined || typeof fact === 'string' ? [] : fact.tokens;
}

/** Whether a link's plugin can tell now whether it holds `value` of `field`. */
export const factTold = (known: KnownLink | undefined, field: string, value: string): boolean => !(known?.untold?.[field] ?? []).includes(value);
