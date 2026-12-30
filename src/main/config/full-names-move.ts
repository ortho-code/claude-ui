import type { AppFileChange } from './app-files';
import type { Meta } from '../sessions/meta-store';
import type { KindManifest } from '@ortho-code/claude-ui-plugin-kit';
import { bareOf, formerlyOf, fullName } from '../../shared/plugins/full-names';
import type { LoadedPlugin } from '../plugins/runs';
import { coreFields } from '../../shared/query/fields';
import { NEEDS_YOU, STATUSES } from '../../shared/status/looks';
import type { NeedsYouRegistry } from '../../shared/status/needs-you';
import { CORE_ROW_MARKS } from '../../shared/views/view';
import { pluginKind } from '../../shared/plugins/kinds';
import { renameQuery, type FieldSyntax, type Formerly, type Vocabulary } from '../../shared/query/parse';

/**
 * WHAT THE APP KEEPS ITSELF, RENAMED ONCE TO FULL NAMES (decision 0375): what `settings.json` and the app's data name of a plugin's by the bare name it had before names were full, written by its full name.
 * Pure: it says what changes, and its caller writes it.
 */

/** How a bare name is renamed: what each bare name is now, and the fields a query may name, to rename a query term by term. */
export interface Renaming {
  formerly: Formerly;
  vocabulary: Vocabulary;
}

/**
 * The renaming every plugin read makes, switched off or not: each kind's fields, `has:` listing each kind, and `needs:` listing each needs-you type and category, `needsYou` by their full names.
 * A bare name the app has itself, in `appWords`, is the app's and never renamed, though a plugin's own id may now be the same.
 */
export function renamingOf(kinds: readonly KindManifest[], needsYou: readonly string[] = [], appWords: ReadonlySet<string> = new Set()): Renaming {
  const fields = kinds.flatMap((kind) => pluginKind(kind).fields);
  const has: FieldSyntax = { kind: 'word', values: kinds.map((kind) => ({ value: kind.id })) };
  const needs: FieldSyntax = { kind: 'word', values: needsYou.map((value) => ({ value })) };
  const vocabulary: Vocabulary = new Map<string, FieldSyntax>([['has', has], ['needs', needs], ...fields.map((field): [string, FieldSyntax] => [field.name, field])]);
  const formerly = formerlyOf([...vocabulary.keys(), ...kinds.map((kind) => kind.id), ...needsYou]);
  return { formerly: new Map([...formerly].filter(([bare]) => !appWords.has(bare))), vocabulary };
}

/** The full names of what each plugin's needs-you files declare, by their own ids: what `renamingOf` renames a type or a category to. */
const needsYouNames = (plugins: readonly LoadedPlugin[]): string[] =>
  plugins.flatMap((plugin) => plugin.needsYou.flatMap(({ json }) => (isObject(json) && typeof json.id === 'string' && !json.id.includes('/') ? [fullName(plugin.name, json.id)] : [])));

/**
 * The words the app had when this move was written, in 0.5.0, that it has since given to a plugin it ships, such as `note` and `pinned`, which the notes and pins plugins name in full now.
 * Still the app's to this move, so a user upgrading from 0.5.0 with a plugin of an own id of that name does not have it renamed into that plugin's; a step that takes a word out of the app adds it here.
 */
const WORDS_SINCE_GIVEN: readonly string[] = ['note', 'pin', 'pinned', 'set-aside', 'due', 'working'];

/** The names the app has itself: its own fields and their values, its needs-you types and categories in `app` among them, the row's own marks, the statuses and `needs-you` the strength order and the looks name, and those it has given to a plugin since (`WORDS_SINCE_GIVEN`). */
export function appWordsOf(app: NeedsYouRegistry): Set<string> {
  // A plugin's field is named in full, so the fields named bare are the app's, and only their values are its words.
  const fields = [...coreFields(app).fields.values()].filter((field) => bareOf(field.name) === null);
  return new Set([...fields.map((field) => field.name), ...fields.flatMap((field) => (field.values ?? []).map((value) => value.value)), ...CORE_ROW_MARKS, ...STATUSES, NEEDS_YOU, ...WORDS_SINCE_GIVEN].filter((name) => bareOf(name) === null));
}

/** The renaming of every plugin read, switched off or not, against the app's own needs-you types and categories `app`. */
export const renamingFor = (plugins: readonly LoadedPlugin[], app: NeedsYouRegistry): Renaming =>
  renamingOf(
    plugins.flatMap((plugin) => plugin.manifest.links.kinds),
    needsYouNames(plugins),
    appWordsOf(app),
  );

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** A name as it is now: its full name where `formerly` has one, any other as it is. */
const nameNow = (name: unknown, renaming: Renaming): unknown => (typeof name === 'string' ? (renaming.formerly.get(name) ?? name) : name);

/** A list of names with each renamed; null where none changes, or where it is no list. */
function namesNow(names: unknown, renaming: Renaming): unknown[] | null {
  if (!Array.isArray(names)) return null;
  const now = names.map((name) => nameNow(name, renaming));
  return now.some((name, at) => name !== names[at]) ? now : null;
}

/** A query with each bare name renamed; null where nothing changes, or where it is no text. */
function queryNow(query: unknown, renaming: Renaming): string | null {
  if (typeof query !== 'string') return null;
  const now = renameQuery(query, renaming.vocabulary, renaming.formerly);
  return now === query ? null : now;
}

/** The edits to `sessionActions`: each place's items and the hidden items, by their names now. */
function sessionActionsEdits(value: unknown, renaming: Renaming): AppFileChange[] {
  if (!isObject(value)) return [];
  const places = Array.isArray(value.places) ? value.places : [];
  const items = places.flatMap((place: unknown, at) => {
    const now = isObject(place) ? namesNow(place.items, renaming) : null;
    return now === null ? [] : [{ path: ['sessionActions', 'places', at, 'items'], value: now }];
  });
  const hidden = namesNow(value.hidden, renaming);
  return [...items, ...(hidden === null ? [] : [{ path: ['sessionActions', 'hidden'], value: hidden }])];
}

/** The edits to `views`: each view's query, what it floats and its sort, and each section's query, the marks it hides and its sort, by their names now. */
function viewsEdits(value: unknown, renaming: Renaming): AppFileChange[] {
  if (!isObject(value)) return [];
  return Object.entries(value).flatMap(([id, change]) => {
    if (!isObject(change)) return [];
    const queries = (['query', 'floats'] as const).flatMap((field) => {
      const now = queryNow(change[field], renaming);
      return now === null ? [] : [{ path: ['views', id, field], value: now }];
    });
    const sort = nameNow(change.sort, renaming);
    const sections = isObject(change.sections) ? Object.entries(change.sections) : [];
    return [
      ...queries,
      ...(sort === change.sort ? [] : [{ path: ['views', id, 'sort'], value: sort }]),
      ...sections.flatMap(([section, fields]) => {
        if (!isObject(fields)) return [];
        const sectionQuery = queryNow(fields.query, renaming);
        const hides = namesNow(fields.hides, renaming);
        const sectionSort = nameNow(fields.sort, renaming);
        return [
          ...(sectionQuery === null ? [] : [{ path: ['views', id, 'sections', section, 'query'], value: sectionQuery }]),
          ...(hides === null ? [] : [{ path: ['views', id, 'sections', section, 'hides'], value: hides }]),
          ...(sectionSort === fields.sort ? [] : [{ path: ['views', id, 'sections', section, 'sort'], value: sectionSort }]),
        ];
      }),
    ];
  });
}

/**
 * The edits that rename a setting by id, such as `needsYou`: each entry a bare key names moved to its full name, unless the setting names the full one already, when the bare one only goes; and each entry's fields as `fieldsNow` names them now.
 */
function keyedEdits(setting: string, value: unknown, renaming: Renaming, fieldsNow: (entry: Record<string, unknown>) => Record<string, unknown>): AppFileChange[] {
  if (!isObject(value)) return [];
  return Object.entries(value).flatMap(([key, entry]): AppFileChange[] => {
    const now = isObject(entry) ? fieldsNow(entry) : entry;
    const full = renaming.formerly.get(key);
    if (full !== undefined) return [...(full in value ? [] : [{ path: [setting, full], value: now }]), { path: [setting, key], value: undefined }];
    if (!isObject(entry) || !isObject(now)) return [];
    return Object.entries(now).flatMap(([field, changed]) => (changed === entry[field] ? [] : [{ path: [setting, key, field], value: changed }]));
  });
}

/** A needs-you entry's fields by their names now: its `when` and `from` queries and the `category` a type files under. */
const needsYouFieldsNow = (entry: Record<string, unknown>, renaming: Renaming): Record<string, unknown> => ({
  ...entry,
  ...Object.fromEntries((['when', 'from'] as const).flatMap((field) => {
    const now = queryNow(entry[field], renaming);
    return now === null ? [] : [[field, now]];
  })),
  ...('category' in entry ? { category: nameNow(entry.category, renaming) } : {}),
});

/** The edits that rename what `settings.json`, as `json`, names bare: none where it names nothing so. */
export function settingsEdits(json: Record<string, unknown>, renaming: Renaming): AppFileChange[] {
  const strength = namesNow(json.strength, renaming);
  return [
    ...sessionActionsEdits(json.sessionActions, renaming),
    ...viewsEdits(json.views, renaming),
    ...keyedEdits('needsYou', json.needsYou, renaming, (entry) => needsYouFieldsNow(entry, renaming)),
    ...keyedEdits('looks', json.looks, renaming, (entry) => ('looksLike' in entry ? { ...entry, looksLike: nameNow(entry.looksLike, renaming) } : entry)),
    ...(strength === null ? [] : [{ path: ['strength'], value: strength }]),
  ];
}

/**
 * The edits that rename what `settings.json`, as `json`, names bare where it names a thing rather than keys by it: each query, of a view, a section and a needs-you entry, a section's `hides` and `sessionActions`; every id a setting is keyed by stays as it is.
 * For a word the app gave a plugin it ships, whose bare name a plugin's own kind or needs-you type may have as its id still.
 */
export function namingEdits(json: Record<string, unknown>, renaming: Renaming): AppFileChange[] {
  const needsYou = isObject(json.needsYou) ? Object.entries(json.needsYou) : [];
  return [
    ...sessionActionsEdits(json.sessionActions, renaming),
    ...viewsEdits(json.views, renaming),
    ...needsYou.flatMap(([key, entry]) =>
      isObject(entry)
        ? (['when', 'from'] as const).flatMap((field) => {
            const now = queryNow(entry[field], renaming);
            return now === null ? [] : [{ path: ['needsYou', key, field], value: now }];
          })
        : [],
    ),
  ];
}

/** `meta`'s queries with what they name bare renamed in place: what the needs-you types saw by their texts, and the filter's text. */
export function renameMetaQueries(meta: Meta, renaming: Renaming): void {
  for (const seen of Object.values(meta.needsYouSeen ?? {})) seen.query = seen.query.split('\n').map((text) => renameQuery(text, renaming.vocabulary, renaming.formerly)).join('\n');
  meta.ui.query = renameQuery(meta.ui.query, renaming.vocabulary, renaming.formerly);
}

/** `meta` with what it names bare renamed in place: the held links' kinds, each reason's type and link, what the needs-you types saw by their ids and texts, and the filter's text; whether anything changed. */
export function renameMeta(meta: Meta, renaming: Renaming): boolean {
  const before = JSON.stringify(meta);
  const now = (name: string): string => renaming.formerly.get(name) ?? name;
  for (const links of Object.values(meta.heldLinks)) for (const link of links) link.kind = now(link.kind);
  for (const reasons of [...Object.values(meta.needsYou), ...Object.values(meta.needsYouHistory)]) {
    for (const reason of reasons) {
      reason.type = now(reason.type);
      if ('link' in reason) reason.link = { ...reason.link, kind: now(reason.link.kind) };
    }
  }
  if (meta.needsYouSeen !== null) meta.needsYouSeen = Object.fromEntries(Object.entries(meta.needsYouSeen).map(([type, seen]) => [now(type), seen]));
  renameMetaQueries(meta, renaming);
  return JSON.stringify(meta) !== before;
}
