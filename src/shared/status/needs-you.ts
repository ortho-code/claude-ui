/**
 * THE NEEDS-YOU CATEGORIES AND TYPES: every reason a session needs you is of a type, and every type belongs to a category, a section of Now.
 * The app's own come as files it ships (`bundled/needs-you/`), one object each, written as a person's own would be, so each can be changed or switched off by its id like anything else the app ships.
 * Pure, so main's reading and the tests check them by the same rules.
 */

import type { ReasonLink } from '@ortho-code/claude-ui-plugin-kit';
import { overriddenById, type FieldCheck } from '../config/overrides';
import { formerlyOf, fullName } from '../plugins/full-names';
import type { NeedsYou } from '../types';

/** Whether a reason was marked for a link, which it names. */
export function isLinkReason(reason: NeedsYou): reason is Extract<NeedsYou, { link: ReasonLink }> {
  return 'link' in reason;
}

/** A category: a section of Now, with its name and its place, lower first. */
export interface NeedsYouCategory {
  id: string;
  label: string;
  order: number;
  enabled: boolean;
}

/** What settles a reason of a type beside what settles every reason (your act, the type switched off, a newer reason of its link): also its query no longer matching, or nothing more. */
export type Settles = 'stops-matching' | 'stays';

const SETTLES: readonly Settles[] = ['stops-matching', 'stays'];

/**
 * A type: one reason a session can need you, with its name and the category it belongs to.
 * One with `of` fires per link of that kind when the link starts to match `when`; one without fires on an event of the app's own, such as claude asking.
 */
export interface NeedsYouType {
  id: string;
  label: string;
  category: string;
  enabled: boolean;
  /** The kind of link it fires per link of; null for a type that fires on an event. */
  of: string | null;
  /** The query a link starts to match when the type fires, as written; null without `of`. */
  when: string | null;
  /** Where given, it fires only for a link that matched this query the last time it was seen. */
  from: string | null;
  /** The roles you have on a link it fires for (decided 2026-11-06 for a PR's); null for every role. */
  roles: string[] | null;
  settles: Settles;
  /** What a reason's line says changed, such as `checks failed`; null for its label. */
  says: string | null;
}

/** Every category in order and every type, as checked. */
export interface NeedsYouRegistry {
  categories: NeedsYouCategory[];
  types: NeedsYouType[];
}

/** No categories and no types: what the window has before main has read them. */
export const NO_NEEDS_YOU_TYPES: NeedsYouRegistry = { categories: [], types: [] };

/** The category a type belongs to, by id; null for a type the registry does not have. */
export function categoryOf(registry: NeedsYouRegistry, type: string): string | null {
  return registry.types.find((t) => t.id === type)?.category ?? null;
}

/** One file's object, by the file's name, for the mistakes to name it. */
export interface NeedsYouFile {
  name: string;
  json: unknown;
}

/** The fields each kind may carry; any other is a mistake, so a misspelt field is named rather than ignored. */
export const FIELDS: Record<'category' | 'type', readonly string[]> = {
  category: ['kind', 'id', 'label', 'order', 'enabled'],
  type: ['kind', 'id', 'label', 'category', 'enabled', 'of', 'when', 'from', 'roles', 'settles', 'says'],
};

/** The fields only a type with `of` has, which fire and settle it per link. */
const LINK_FIELDS = ['when', 'from', 'roles', 'settles', 'says'] as const;

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';

/** The roles a type of a kind may list, by the kind's id: null where the kind names none, so any role is taken. */
export type RolesOf = (of: string) => readonly string[] | null;

/** The app ships no kind of link of its own, so any role is taken where no plugin's kind names its roles. */
const APP_ROLES: RolesOf = () => null;

/** What is wrong with `roles` on a type of `of`, said after the field's name, or null: a list of one or more roles, each once, each one its kind names where it names any (`rolesOf`). */
function rolesProblem(value: unknown, of: string | null, rolesOf: RolesOf): string | null {
  if (of === null) return 'belongs only to a type with "of"';
  const allowed = rolesOf(of);
  const words = allowed?.map((role) => `"${role}"`).join(', ') ?? '';
  const isList = Array.isArray(value) && value.length > 0 && value.every(isText);
  if (!isList) return allowed !== null ? `is not a list of one or more of ${words}` : 'is not a list of one or more roles';
  const unknown = allowed !== null ? value.filter((role) => !allowed.includes(role)) : [];
  if (unknown.length > 0) return `names ${unknown.map((role) => JSON.stringify(role)).join(', ')}, which is not one of ${words}`;
  if (new Set(value).size < value.length) return 'names a role more than once';
  return null;
}

/** What is wrong with `settles`, said after the field's name, or null. */
const settlesProblem = (value: unknown): string | null => (SETTLES.includes(value as Settles) ? null : `is ${JSON.stringify(value)}, not "stops-matching" or "stays"`);

/** What is wrong with a type's fields that fire it per link, or null: `of` and `when` together, and the rest only with them. */
function linkFieldsProblem(fields: Readonly<Record<string, unknown>>, rolesOf: RolesOf): string | null {
  const { of, when, from, roles, settles, says } = fields;
  if (of === undefined) {
    const stray = LINK_FIELDS.find((field) => fields[field] !== undefined);
    return stray === undefined ? null : `"${stray}" belongs only to a type with "of"`;
  }
  if (!isText(of)) return '"of" is not text';
  if (!isText(when)) return '"when" is missing or empty';
  if (from !== undefined && !isText(from)) return '"from" is not text';
  const wrongRoles = roles === undefined ? null : rolesProblem(roles, of, rolesOf);
  if (wrongRoles !== null) return `"roles" ${wrongRoles}`;
  if (says !== undefined && !isText(says)) return '"says" is not text';
  const wrongSettles = settles === undefined ? null : settlesProblem(settles);
  return wrongSettles === null ? null : `"settles" ${wrongSettles}`;
}

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** What is wrong with one file's object, or what it reads as. */
function readOne(json: unknown, rolesOf: RolesOf): { problem: string } | { category: NeedsYouCategory } | { type: NeedsYouType } {
  if (typeof json !== 'object' || json === null || Array.isArray(json)) return { problem: 'holds no object' };
  const fields = json as Record<string, unknown>;
  const { kind, id, label, enabled } = fields;
  if (kind !== 'category' && kind !== 'type') return { problem: `"kind" is ${JSON.stringify(kind)}, not "category" or "type"` };
  const unknown = Object.keys(fields).filter((key) => !FIELDS[kind].includes(key));
  if (unknown.length > 0) return { problem: `a ${kind} has no ${unknown.map((key) => `"${key}"`).join(', ')}` };
  if (!isText(id)) return { problem: '"id" is missing or empty' };
  if (!isText(label)) return { problem: '"label" is missing or empty' };
  if (enabled !== undefined && typeof enabled !== 'boolean') return { problem: '"enabled" is not true or false' };
  if (kind === 'category') {
    const { order } = fields;
    if (typeof order !== 'number' || !Number.isFinite(order)) return { problem: '"order" is not a number' };
    return { category: { id, label, order, enabled: enabled ?? true } };
  }
  const { category } = fields;
  if (!isText(category)) return { problem: '"category" is missing or empty' };
  const wrong = linkFieldsProblem(fields, rolesOf);
  if (wrong !== null) return { problem: wrong };
  const text = (field: string): string | null => (isText(fields[field]) ? (fields[field]) : null);
  const roles = fields.roles as string[] | undefined;
  return {
    type: {
      id,
      label,
      category,
      enabled: enabled ?? true,
      of: text('of'),
      when: text('when'),
      from: text('from'),
      roles: roles === undefined ? null : [...roles],
      settles: (fields.settles as Settles | undefined) ?? 'stops-matching',
      says: text('says'),
    },
  };
}

/** What a plugin's type files may name: its own kinds, with the roles each declares, and the categories there are, the app's and the plugins'; and the plugin's full name, which names its types. */
export interface PluginTypesScope {
  plugin: string;
  kinds: readonly string[];
  rolesOf: RolesOf;
  categories: ReadonlySet<string>;
  /** Whether the plugin has window code, which marks a type of its own that names no kind (`of`), through `app.needsYou` (decision 0391). */
  marksItself?: boolean;
}

/** Whether `json`, a needs-you file, says it is a category, which a plugin's types are read without (`pluginCategories`). */
const saysCategory = (json: unknown): boolean => typeof json === 'object' && json !== null && (json as { kind?: unknown }).kind === 'category';

/** `categories` in their order, two at the same place by id. */
const inCategoryOrder = (categories: NeedsYouCategory[]): NeedsYouCategory[] => categories.sort((a, b) => a.order - b.order || compare(a.id, b.id));

/** Why a plugin's category or type cannot have `own` as its own id, or null: a `/` would hide where its plugin's name ends in its full name. */
const ownIdProblem = (own: string): string | null => (own.includes('/') ? `the id "${own}" holds a "/", which a plugin's own id may not` : null);

/**
 * A plugin's categories, from the files its manifest lists in `needsYou`, checked as the app's are, each named by the plugin's full name and its own id, which no other of the plugin's categories has (decision 0376); a category file with a mistake is left out and named, and its types are `pluginTypes`'.
 * In their order, as the app's are.
 */
export function pluginCategories(files: readonly NeedsYouFile[], plugin: string): { categories: NeedsYouCategory[]; problems: string[] } {
  const problems: string[] = [];
  const categories: NeedsYouCategory[] = [];
  const ids = new Set<string>();
  for (const { name, json } of files.filter((file) => saysCategory(file.json))) {
    const one = readOne(json, APP_ROLES);
    const problem = !('category' in one) ? ('problem' in one ? one.problem : 'not a category') : (ownIdProblem(one.category.id) ?? (ids.has(one.category.id) ? `the id "${one.category.id}" is taken already` : null));
    if (problem !== null || !('category' in one)) {
      problems.push(`${name}: ${problem}`);
      continue;
    }
    ids.add(one.category.id);
    categories.push({ ...one.category, id: fullName(plugin, one.category.id) });
  }
  return { categories: inCategoryOrder(categories), problems };
}

/** `registry` with `categories` placed among its own, in their order. */
/** `registry` with `categories` and `types` placed among its own: categories in their order, two at one place by id, types in the order of their ids; `registry` itself where both are empty. */
export function withPlaced(registry: NeedsYouRegistry, categories: readonly NeedsYouCategory[], types: readonly NeedsYouType[]): NeedsYouRegistry {
  if (categories.length === 0 && types.length === 0) return registry;
  return {
    categories: categories.length === 0 ? registry.categories : inCategoryOrder([...registry.categories, ...categories]),
    types: types.length === 0 ? registry.types : [...registry.types, ...types].sort((a, b) => compare(a.id, b.id)),
  };
}

/** What a problem with a name adds where it names one of `names` by the bare name it had before names were full: the full name to write. */
function fullOf(bare: string | null, names: Iterable<string>): string {
  const full = bare === null ? undefined : formerlyOf(names).get(bare);
  return full === undefined ? '' : `; write its full name, "${full}"`;
}

/**
 * A plugin's types, from the files its manifest lists in `needsYou`, checked as the app's are and more: each of one of the plugin's own kinds, in a category there is, the app's or a plugin's by its full name, and named by the plugin's full name and its own id, which no other of the plugin's types has (decision 0376); a file with a mistake is left out and named, and a category file is `pluginCategories`'.
 * In the order of their ids, as the app's are.
 */
export function pluginTypes(files: readonly NeedsYouFile[], scope: PluginTypesScope): { types: NeedsYouType[]; problems: string[] } {
  const problems: string[] = [];
  const types: NeedsYouType[] = [];
  const ids = new Set<string>();
  for (const { name, json } of files.filter((file) => !saysCategory(file.json))) {
    const one = readOne(json, scope.rolesOf);
    let problem: string | null;
    if ('problem' in one) problem = one.problem;
    else if (!('type' in one)) continue;
    else if (one.type.of === null && scope.marksItself !== true) problem = '"of" is missing, which only a plugin with window code may leave out, since its code marks such a type';
    else if (one.type.of !== null && !scope.kinds.includes(one.type.of)) problem = `"of" is ${JSON.stringify(one.type.of)}, which is no kind of this plugin's own${fullOf(one.type.of, scope.kinds)}`;
    else if (!scope.categories.has(one.type.category)) problem = `no category has the id "${one.type.category}"${fullOf(one.type.category, scope.categories)}`;
    else problem = ownIdProblem(one.type.id) ?? (ids.has(one.type.id) ? `the id "${one.type.id}" is taken already` : null);
    if (problem !== null || !('type' in one)) {
      problems.push(`${name}: ${problem}`);
      continue;
    }
    ids.add(one.type.id);
    types.push({ ...one.type, id: fullName(scope.plugin, one.type.id) });
  }
  return { types: types.sort((a, b) => compare(a.id, b.id)), problems };
}

/**
 * The categories and types the files hold, checked: a file with a mistake is left out whole and named, as are an id two files share (both left out) and a type naming a category no file holds.
 * Categories come in their order, two at the same place by id; types in the order of their ids.
 */
export function needsYouRegistry(files: readonly NeedsYouFile[], rolesOf: RolesOf = APP_ROLES): { registry: NeedsYouRegistry; problems: string[] } {
  const problems: string[] = [];
  const read: { name: string; item: { category: NeedsYouCategory } | { type: NeedsYouType } }[] = [];
  for (const { name, json } of files) {
    const one = readOne(json, rolesOf);
    if ('problem' in one) problems.push(`${name}: ${one.problem}`);
    else read.push({ name, item: one });
  }
  const idOf = (item: { category: NeedsYouCategory } | { type: NeedsYouType }): string => ('category' in item ? item.category.id : item.type.id);
  const byId = new Map<string, string[]>();
  for (const { name, item } of read) byId.set(idOf(item), [...(byId.get(idOf(item)) ?? []), name]);
  for (const [id, names] of byId) if (names.length > 1) problems.push(`${names.join(', ')}: all have the id "${id}", so none is used`);
  const unique = read.filter(({ item }) => byId.get(idOf(item))!.length === 1);
  const categories = inCategoryOrder(unique.flatMap(({ item }) => ('category' in item ? [item.category] : [])));
  const known = new Set(categories.map((category) => category.id));
  const types: NeedsYouType[] = [];
  for (const { name, item } of unique) {
    if (!('type' in item)) continue;
    if (known.has(item.type.category)) types.push(item.type);
    else problems.push(`${name}: no category has the id "${item.type.category}"`);
  }
  types.sort((a, b) => compare(a.id, b.id));
  return { registry: { categories, types }, problems };
}

/** What `needsYou` in settings.json changes on one category or type the app ships, by its id: a category its `label`, `order` and `enabled`, a type its `label`, `category` and `enabled`, and a type with `of` its `when`, `from`, `roles` and `settles`. */
export type NeedsYouChange = Partial<Pick<NeedsYouCategory, 'label' | 'order' | 'enabled'> & Pick<NeedsYouType, 'category' | 'settles'> & { when: string; from: string; roles: string[] }>;

/**
 * The bundled categories and types with `changes`, `needsYou` in settings.json, applied by id, field by field (`overriddenById`), the ids of the entries used, and what is wrong with the others, each named by its id.
 * A type may only name a category there is; categories come in their order again afterwards, so a changed `order` moves one.
 */
export function withChanges(registry: NeedsYouRegistry, changes: Readonly<Record<string, unknown>>, rolesOf: RolesOf = APP_ROLES): { registry: NeedsYouRegistry; used: string[]; problems: string[] } {
  // Each entry as an override named by its id; one that holds no object is left as it is, for the rule to name.
  const overrides = Object.entries(changes).map(([id, fields]) => ({ name: JSON.stringify(id), json: typeof fields === 'object' && fields !== null && !Array.isArray(fields) ? { ...fields, id } : fields }));
  const categoryIds = new Set(registry.categories.map((category) => category.id));
  const ofById = new Map(registry.types.map((type) => [type.id, type.of]));
  const label: FieldCheck = (value) => (isText(value) ? null : 'is not text');
  const enabled: FieldCheck = (value) => (typeof value === 'boolean' ? null : 'is not true or false');
  /** A check of a field only a type with `of` has. */
  const ofLink =
    (check: (value: unknown, of: string) => string | null): FieldCheck =>
    (value, id) => {
      const of = ofById.get(id) ?? null;
      return of === null ? 'belongs only to a type with "of"' : check(value, of);
    };
  const query = ofLink((value) => (isText(value) ? null : 'is not text'));
  const { items, used, problems } = overriddenById(
    [...registry.categories.map((category) => ({ ...category, kind: 'category' as const })), ...registry.types.map((type) => ({ ...type, kind: 'type' as const }))],
    overrides,
    {
      category: { label, enabled, order: (value) => (typeof value === 'number' && Number.isFinite(value) ? null : 'is not a number') },
      type: {
        label,
        enabled,
        category: (value) => (typeof value === 'string' && categoryIds.has(value) ? null : `is ${JSON.stringify(value)}, which no category has as its id`),
        when: query,
        from: query,
        roles: ofLink((value, of) => rolesProblem(value, of, rolesOf)),
        settles: ofLink(settlesProblem),
      },
    },
  );
  const categories = items.flatMap((item) => (item.kind === 'category' ? [{ id: item.id, label: item.label, order: item.order, enabled: item.enabled }] : [])).sort((a, b) => a.order - b.order || compare(a.id, b.id));
  const types = items.flatMap((item): NeedsYouType[] =>
    item.kind === 'type' ? [{ id: item.id, label: item.label, category: item.category, enabled: item.enabled, of: item.of, when: item.when, from: item.from, roles: item.roles === null ? null : [...item.roles], settles: item.settles, says: item.says }] : [],
  );
  return { registry: { categories, types }, used, problems };
}

/**
 * Whether a type marks a session: on itself, and its category on.
 * A type the registry does not have is on, so nothing is switched off on a guess, such as before main has answered.
 */
export function typeIsOn(registry: NeedsYouRegistry, type: string): boolean {
  const found = registry.types.find((t) => t.id === type);
  if (found === undefined) return true;
  return found.enabled && registry.categories.find((category) => category.id === found.category)?.enabled !== false;
}

/**
 * Whether a type fires for a link you have `role` on, by the roles it lists (`NeedsYouType.roles`), whether or not it is on (`typeIsOn`).
 * A type that lists none fires for every role, as does one the registry does not have; a role not known fires no type that lists roles, so nothing is marked on a guess.
 */
export function firesFor(registry: NeedsYouRegistry, type: string, role: string | null): boolean {
  const roles = registry.types.find((t) => t.id === type)?.roles ?? null;
  return roles === null || (role !== null && roles.includes(role));
}

/** Whether a type marks a session now for a link you have `role` on: on (`typeIsOn`), and listing that role (`firesFor`). */
export function typeMarksFor(registry: NeedsYouRegistry, type: string, role: string | null): boolean {
  return typeIsOn(registry, type) && firesFor(registry, type, role);
}

/** What a plugin gives the needs-you registry: its name, the files its manifest lists in `needsYou`, and its own kinds, with the roles each declares. */
export interface PluginNeedsYou {
  name: string;
  files: readonly NeedsYouFile[];
  kinds: readonly { id: string; roles: readonly { value: string }[] }[];
  /** Whether it has window code, which may mark types of its own that name no kind. */
  marksItself?: boolean;
}

/**
 * The categories and types of `plugins`, placed against `app`: every plugin's categories first, each named by its plugin's full name (`pluginCategories`), then each plugin's types, checked against its own kinds and their roles and the categories of the app and of every plugin, and named so too (`pluginTypes`).
 * Each problem is named by its file's path in the config folder, `plugins/<name>/…`; the types' queries are left to the caller, which knows the kinds of link in force.
 */
export function pluginsNeedsYou(app: NeedsYouRegistry, plugins: readonly PluginNeedsYou[]): { categories: NeedsYouCategory[]; types: NeedsYouType[]; problems: string[] } {
  const problems: string[] = [];
  const categories: NeedsYouCategory[] = [];
  for (const plugin of plugins) {
    const read = pluginCategories(plugin.files, plugin.name);
    categories.push(...read.categories);
    problems.push(...read.problems.map((problem) => `plugins/${plugin.name}/${problem}`));
  }
  const inForce = new Set([...app.categories, ...categories].map((category) => category.id));
  const types: NeedsYouType[] = [];
  for (const plugin of plugins) {
    const rolesOf: RolesOf = (of) => {
      const roles = plugin.kinds.find((kind) => kind.id === of)?.roles ?? [];
      return roles.length === 0 ? null : roles.map((role) => role.value);
    };
    const read = pluginTypes(plugin.files, { plugin: plugin.name, kinds: plugin.kinds.map((kind) => kind.id), rolesOf, categories: inForce, marksItself: plugin.marksItself === true });
    types.push(...read.types);
    problems.push(...read.problems.map((problem) => `plugins/${plugin.name}/${problem}`));
  }
  return { categories: inCategoryOrder(categories), types, problems };
}
