import { linkKinds } from '../links/registry';
import type { FieldRegistry } from '../query/field';
import { coreFields } from '../query/fields';
import { parseQuery, type OutOfForce } from '../query/parse';
import { needsYouRegistry, withChanges, type NeedsYouFile, type NeedsYouRegistry, type NeedsYouType, type RolesOf } from './needs-you';

/** What is wrong with one type's queries, or null: its `of` a kind of link there is, and its `when` and `from` queries that read by `fields`. */
function queriesProblem(type: NeedsYouType, fields: FieldRegistry, kinds: readonly string[]): string | null {
  if (type.of === null) return null;
  if (!kinds.includes(type.of)) return `"of" is ${JSON.stringify(type.of)}, which no kind of link has as its id`;
  for (const [field, text] of [
    ['when', type.when],
    ['from', type.from],
  ] as const) {
    if (text === null) continue;
    const [problem] = parseQuery(text, fields.fields, fields.formerly, fields.out).problems;
    if (problem !== undefined) return `"${field}" does not read: ${problem.message}`;
  }
  return null;
}

/**
 * The types whose queries read, with the kinds of link in `kinds` and the query fields `fields`, and the others left out, each named by its id with why.
 * Apart from `needsYouRegistry` and `withChanges`, since the fields a query reads by are made from the registry itself (`coreFields`).
 */
export function withQueriesChecked(registry: NeedsYouRegistry, fields: FieldRegistry, kinds: readonly string[]): { registry: NeedsYouRegistry; problems: string[] } {
  const problems: string[] = [];
  const types = registry.types.filter((type) => {
    const problem = queriesProblem(type, fields, kinds);
    if (problem !== null) problems.push(`"${type.id}": ${problem}`);
    return problem === null;
  });
  return { registry: { ...registry, types }, problems };
}

/** `read` with its types' queries checked by the kinds of link registered now and the fields they give (`withQueriesChecked`), its problems first. */
function queriesCheckedNow(read: { registry: NeedsYouRegistry; problems: string[] }, out: OutOfForce = []): { registry: NeedsYouRegistry; problems: string[] } {
  const checked = withQueriesChecked(read.registry, coreFields(read.registry, out), linkKinds().map((kind) => kind.id));
  return { registry: checked.registry, problems: [...read.problems, ...checked.problems] };
}

/** The roles each kind of link registered now names, by its id; null where it names none. */
const rolesNow: RolesOf = (of) => {
  const roles = linkKinds().find((kind) => kind.id === of)?.roles ?? [];
  return roles.length === 0 ? null : roles;
};

/** The categories and types `files` hold, checked as files (`needsYouRegistry`), their roles by the kinds registered now, and then by their queries. */
export function needsYouFromFiles(files: readonly NeedsYouFile[]): { registry: NeedsYouRegistry; problems: string[] } {
  return queriesCheckedNow(needsYouRegistry(files, rolesNow));
}

/**
 * The bundled categories and types with `needsYou` in settings.json applied (`withChanges`), the ids of the entries used, and then checked by their queries, so a `when` changed to one that does not read, or a role its kind does not name, is a mistake of that entry's.
 * An entry that makes its type's query not read is left out, and its type stays as the app ships it, as an entry with any other mistake does.
 */
export function withChangesChecked(bundled: NeedsYouRegistry, changes: Readonly<Record<string, unknown>>, out: OutOfForce = []): { registry: NeedsYouRegistry; used: string[]; problems: string[] } {
  const kinds = linkKinds().map((kind) => kind.id);
  const entries = { ...changes };
  const leftOut: string[] = [];
  for (;;) {
    const applied = withChanges(bundled, entries, rolesNow);
    const fields = coreFields(applied.registry, out);
    const unread = applied.registry.types.flatMap((type) => {
      const problem = applied.used.includes(type.id) ? queriesProblem(type, fields, kinds) : null;
      return problem === null ? [] : [{ id: type.id, problem }];
    });
    if (unread.length === 0) {
      const checked = queriesCheckedNow(applied, out);
      return { registry: checked.registry, used: applied.used, problems: [...checked.problems, ...leftOut] };
    }
    for (const { id, problem } of unread) {
      delete entries[id];
      leftOut.push(`"${id}": ${problem}`);
    }
  }
}
