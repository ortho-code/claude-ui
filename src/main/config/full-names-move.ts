import type { AppFileChange } from './app-files';
import type { Meta } from '../sessions/meta-store';
import type { KindManifest } from '../../shared/plugins/contract';
import { formerlyOf } from '../../shared/plugins/full-names';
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

/** The renaming the kinds of every plugin read make, switched off or not: each kind's fields, and `has:` listing each kind. */
export function renamingOf(kinds: readonly KindManifest[]): Renaming {
  const fields = kinds.flatMap((kind) => pluginKind(kind).fields);
  const has: FieldSyntax = { kind: 'word', values: kinds.map((kind) => ({ value: kind.id })) };
  const vocabulary: Vocabulary = new Map<string, FieldSyntax>([['has', has], ...fields.map((field): [string, FieldSyntax] => [field.name, field])]);
  return { formerly: formerlyOf([...vocabulary.keys(), ...kinds.map((kind) => kind.id)]), vocabulary };
}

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

/** The edits to `views`: each view's query, and each section's query and the marks it hides, by their names now. */
function viewsEdits(value: unknown, renaming: Renaming): AppFileChange[] {
  if (!isObject(value)) return [];
  return Object.entries(value).flatMap(([id, change]) => {
    if (!isObject(change)) return [];
    const query = queryNow(change.query, renaming);
    const sections = isObject(change.sections) ? Object.entries(change.sections) : [];
    return [
      ...(query === null ? [] : [{ path: ['views', id, 'query'], value: query }]),
      ...sections.flatMap(([section, fields]) => {
        if (!isObject(fields)) return [];
        const sectionQuery = queryNow(fields.query, renaming);
        const hides = namesNow(fields.hides, renaming);
        return [...(sectionQuery === null ? [] : [{ path: ['views', id, 'sections', section, 'query'], value: sectionQuery }]), ...(hides === null ? [] : [{ path: ['views', id, 'sections', section, 'hides'], value: hides }])];
      }),
    ];
  });
}

/** The edits to `needsYou`: each type's `when` and `from` query, by its names now. */
function needsYouEdits(value: unknown, renaming: Renaming): AppFileChange[] {
  if (!isObject(value)) return [];
  return Object.entries(value).flatMap(([id, change]) =>
    isObject(change)
      ? (['when', 'from'] as const).flatMap((field) => {
          const now = queryNow(change[field], renaming);
          return now === null ? [] : [{ path: ['needsYou', id, field], value: now }];
        })
      : [],
  );
}

/** The edits that rename what `settings.json`, as `json`, names bare: none where it names nothing so. */
export function settingsEdits(json: Record<string, unknown>, renaming: Renaming): AppFileChange[] {
  return [...sessionActionsEdits(json.sessionActions, renaming), ...viewsEdits(json.views, renaming), ...needsYouEdits(json.needsYou, renaming)];
}

/** `meta` with what it names bare renamed in place: the held links' kinds, each reason's link, what the needs-you types saw by their texts, and the filter's text; whether anything changed. */
export function renameMeta(meta: Meta, renaming: Renaming): boolean {
  const before = JSON.stringify(meta);
  const kindNow = (kind: string): string => renaming.formerly.get(kind) ?? kind;
  for (const links of Object.values(meta.heldLinks)) for (const link of links) link.kind = kindNow(link.kind);
  for (const reasons of [...Object.values(meta.needsYou), ...Object.values(meta.needsYouHistory)]) for (const reason of reasons) if ('link' in reason) reason.link = { ...reason.link, kind: kindNow(reason.link.kind) };
  for (const seen of Object.values(meta.needsYouSeen ?? {})) seen.query = seen.query.split('\n').map((text) => renameQuery(text, renaming.vocabulary, renaming.formerly)).join('\n');
  meta.ui.query = renameQuery(meta.ui.query, renaming.vocabulary, renaming.formerly);
  return JSON.stringify(meta) !== before;
}
