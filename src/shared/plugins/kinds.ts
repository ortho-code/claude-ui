import type { Link, LinkKind } from '../links/link';
import type { QueryFacts } from '../query/facts';
import { wordField, type Field } from '../query/field';
import type { SessionSummary } from '../types';
import type { KindField, KindManifest } from '@ortho-code/claude-ui-plugin-kit';
import { factTokens, factTold, factValues, NOTHING_KNOWN, type KnownOfKind } from './known';

/** What the kind's plugin knows, as the process answering the query gives it, or nothing. */
const knownOf = (kind: string, facts: QueryFacts): KnownOfKind => (facts.kindFacts(kind) as KnownOfKind | undefined) ?? NOTHING_KNOWN;

const linksOf = (kind: string, session: SessionSummary, facts: QueryFacts): Link[] => facts.links(session).filter((link) => link.kind === kind);

/** `<id>:`, a session linking one of the kind's links: by the session's role on it, as its plugin knows it, or by its key or a name, without regard to capitals. */
function roleField(kind: KindManifest): Field {
  const roles = new Set(kind.roles.map((role) => role.value));
  return {
    name: kind.id,
    words: `links a ${kind.one}: by your role on it, or by what it is called`,
    kind: 'word',
    values: kind.roles,
    accepts: () => true,
    holds(session, value, _comparison, facts) {
      const wanted = value.toLowerCase();
      const of = knownOf(kind.id, facts);
      return linksOf(kind.id, session, facts).some((link) =>
        roles.has(wanted) ? link.role === wanted : link.key.toLowerCase() === wanted || (of.known(link.key)?.names ?? []).some((name) => name.toLowerCase() === wanted),
      );
    },
    // A role is what its plugin knows; a key or a name is the link's own.
    readsStateOf: (value) => (roles.has(value.toLowerCase()) ? [kind.id] : []),
  };
}

/** `<id>.<name>:`, a session linking one of the kind's links that holds that value, as its plugin last said. */
function knownField(kind: KindManifest, field: KindField): Field {
  const each = (session: SessionSummary, facts: QueryFacts): { key: string; of: KnownOfKind }[] => {
    const of = knownOf(kind.id, facts);
    return linksOf(kind.id, session, facts).map((link) => ({ key: link.key, of }));
  };
  return wordField(
    `${kind.id}.${field.name}`,
    field.words,
    Object.fromEntries(
      field.values.map(({ value, words, tokens }) => [
        value,
        {
          words,
          holds: (session, facts) => each(session, facts).some(({ key, of }) => factValues(of.known(key), field.name).includes(value)),
          readsStateOf: () => [kind.id],
          knows: (session, facts) => each(session, facts).every(({ key, of }) => factTold(of.known(key), field.name, value)),
          ...(tokens
            ? {
                tokens: (session: SessionSummary, facts: QueryFacts) => {
                  const all = each(session, facts)
                    .filter(({ key, of }) => factValues(of.known(key), field.name).includes(value))
                    .map(({ key, of }) => factTokens(of.known(key), field.name, value));
                  return all.some((tokensOf) => tokensOf === null) ? null : all.flatMap((tokensOf) => tokensOf ?? []);
                },
              }
            : {}),
        },
      ]),
    ),
  );
}

/** A plugin's kind of link as every process knows it, from its manifest: its `has:` words, whether Ready to finish asks its links to be settled, the fields it declares, and its free words where it asks for them. */
export function pluginKind(kind: KindManifest): LinkKind {
  return {
    id: kind.id,
    has: kind.has === null ? null : { words: kind.has },
    ...(kind.settles === null ? {} : { settles: kind.settles }),
    ...(kind.roles.length === 0 ? {} : { roles: kind.roles.map((role) => role.value) }),
    fields: [...(kind.roles.length > 0 ? [roleField(kind)] : []), ...kind.fields.map((field) => knownField(kind, field))],
    ...(kind.words
      ? {
          words: (session: SessionSummary, facts: QueryFacts) => {
            const of = knownOf(kind.id, facts);
            return linksOf(kind.id, session, facts).flatMap((link) => [link.label, ...(of.known(link.key)?.names ?? [])]);
          },
        }
      : {}),
  };
}
