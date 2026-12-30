import type { Link } from '../../shared/links/link';
import type { DetailLine, KindManifest, StandingTone } from '@ortho-code/claude-ui-plugin-kit';
import { STANDING_TONES } from '@ortho-code/claude-ui-plugin-kit';
import { pluginKind } from '../../shared/plugins/kinds';
import type { KnownOfKind } from '../../shared/plugins/known';
import type { FieldRegistry } from '../../shared/query/field';
import { linkOnlyFacts } from '../../shared/query/link-facts';
import { holdsOfLink } from '../../shared/query/match-changes';
import { parseQuery } from '../../shared/query/parse';
import { firesFor, type NeedsYouRegistry } from '../../shared/status/needs-you';
import type { SessionSummary } from '../../shared/types';
import { lookClass } from '../status/looks';
import './ink.css';

/**
 * A link's standing: the ink it takes, the words for why, the look of the needs-you type whose state inks it `again`, who it waits on where its strongest state is someone else's to act on, and how a mark's tooltip counts it.
 * Words null while nothing its kind's rules read of it is known, which sets no colour of its own.
 */
export interface Verdict {
  tone: StandingTone;
  words: string | null;
  look: string | null;
  waitsOn: string | null;
  counted: string | null;
}

export const NO_VERDICT: Verdict = { tone: 'normal', words: null, look: null, waitsOn: null, counted: null };

/** A kind's standing as the window reads it: its rules parsed once, with the kind's own fields. */
export interface Standing {
  verdict(session: SessionSummary, link: Link, known: KnownOfKind, registry: NeedsYouRegistry): Verdict;
}

/**
 * The standing of `kind`, from its manifest's rules: a rule holds of a link where its query holds of that link alone and every value it reads can be told (`holdsOfLink`).
 * The first rule holding whose needs-you type fires for the session's role on the link is yours, and inks it, with that type's look for `again`; with none, the link takes the strongest holding rule's words in `normal`, or `muted` where that rule is muted, and where that rule has a type and the role is known, who it waits on.
 */
export function standingOf(kind: KindManifest): Standing {
  const fields: FieldRegistry = { fields: new Map(pluginKind(kind).fields.map((field) => [field.name.toLowerCase(), field])), words: [], formerly: new Map(), out: [] };
  const rules = kind.standing.map((rule) => ({ rule, query: parseQuery(rule.when, fields.fields) }));
  return {
    verdict(session, link, known, registry) {
      const facts = linkOnlyFacts(
        () => [link],
        (id) => (id === kind.id ? known : undefined),
      );
      const holding = rules.filter(({ query }) => holdsOfLink(session, link, query, fields, facts) === true).map(({ rule }) => rule);
      const yours = holding.find((rule) => rule.type !== null && firesFor(registry, rule.type, link.role));
      if (yours) return { tone: yours.tone, words: yours.words, look: yours.tone === 'again' ? yours.type : null, waitsOn: null, counted: yours.counted };
      const [strongest] = holding;
      if (strongest === undefined) return NO_VERDICT;
      const muted = strongest.tone === 'muted';
      const waitsOn = !muted && strongest.type !== null && link.role !== null ? (kind.waitsOn[link.role] ?? null) : null;
      return { tone: muted ? 'muted' : 'normal', words: strongest.words, look: null, waitsOn, counted: waitsOn === null ? strongest.counted : `waiting on ${waitsOn}` };
    },
  };
}

/** The ink that speaks for several links: whatever most needs a person wins, in the needs-you categories' order, so a mark is muted only once every link is; `normal` for none. */
export function rollUpTone(tones: Iterable<StandingTone>): StandingTone {
  const all = new Set(tones);
  return STANDING_TONES.find((tone) => all.has(tone)) ?? 'normal';
}

/** The classes that ink a link's mark or dot: its tone's, and for `again` the look's class (looks.ts), whose colour ink.css takes. */
export function inkClasses(ink: { tone: StandingTone; look: string | null }): string[] {
  return [`tone-${ink.tone}`, ...(ink.tone === 'again' && ink.look !== null ? [lookClass(ink.look)] : [])];
}

/** A mark over several links: their roll-up ink, the look of the first `again` one where that is the ink, and the links that set it counted by how each says it is counted, `1 with failing checks, 2 waiting on the author`. */
export function markOf(verdicts: readonly Pick<Verdict, 'tone' | 'look' | 'counted'>[]): { tone: StandingTone; look: string | null; says: string | null } {
  const tone = rollUpTone(verdicts.map((verdict) => verdict.tone));
  const setting = verdicts.filter((verdict) => verdict.tone === tone);
  const counts = new Map<string, number>();
  for (const { counted } of setting) if (counted !== null) counts.set(counted, (counts.get(counted) ?? 0) + 1);
  return { tone, look: setting.find((verdict) => verdict.look !== null)?.look ?? null, says: [...counts].map(([as, count]) => `${count} ${as}`).join(', ') || null };
}

/** The lines under a link in a list, as what is known of it gives them: a moment written by `moment`, and in the standing's place its words, with the moment after them where given, and who it waits on. */
export function detailLines(lines: readonly DetailLine[], verdict: Verdict, moment: (at: number) => string): string[] {
  return lines.flatMap((line) => {
    if (typeof line === 'string') return [line];
    if ('text' in line) return [`${line.text} ${moment(Date.parse(line.at))}`];
    if (verdict.words === null) return [];
    const words = line.at === undefined ? verdict.words : `${verdict.words} ${moment(Date.parse(line.at))}`;
    return [words, ...(verdict.waitsOn === null ? [] : [`waiting on ${verdict.waitsOn}`])];
  });
}
