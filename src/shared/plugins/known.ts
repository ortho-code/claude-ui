import type { FactValue, KnownLink } from '@ortho-code/claude-ui-plugin-kit';

/**
 * What a plugin's kind of link knows of its links, as the process answering a query gives it (`QueryFacts.kindFacts`): what the plugin telling of a key last printed of it, nothing while that plugin cannot tell, as a service that could not be asked tells nothing.
 * Several plugins may tell of one kind's links, each of its own keys.
 */
export interface KnownOfKind {
  known(key: string): KnownLink | undefined;
}

export const NOTHING_KNOWN: KnownOfKind = { known: () => undefined };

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
