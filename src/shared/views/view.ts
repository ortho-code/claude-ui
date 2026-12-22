import { overriddenById, type FieldCheck } from '../config/overrides';
import { linkKinds } from '../links/registry';
import { markNames } from '../plugins/marks';
import type { FieldRegistry } from '../query/field';
import { parseQuery } from '../query/parse';
import { knownSort, SORTS } from '../query/sorts';
import { sessionSorts } from '../plugins/session-sorts';
import { ID_PATTERN } from '../panels';
import { APP_VENDOR } from '../plugins/manifest';
import { outOfForce } from '../plugins/settings';

/**
 * A VIEW (docs/architecture/session-list.md § Views with sections): which sessions a list holds, by a query, and how it lays them out.
 * The app ships its views as files, one each in `bundled/views/`, and `views` in settings.json changes one by its id, field by field, as `needsYou` changes a needs-you type.
 * Pure, so main reads and checks them and the window draws them by the same rules.
 */

/**
 * What a row says under its title: `time`, when it was last active, its model and its marks; `state`, a line per state it is in, as its dot's tooltip lists them, a reason without "Needs you — " since its section's heading says why it is there, the first beside its marks; `compact`, only where it sits, every state in its tooltip.
 */
export type RowLines = 'time' | 'state' | 'compact';
const ROW_LINES: readonly RowLines[] = ['time', 'state', 'compact'];

/** A mark of the app's own a session row can show, beside its dot, its title and its menu, which every row keeps. */
export type CoreRowMark = 'worktree' | 'siblings' | 'clock';
export const CORE_ROW_MARKS: readonly CoreRowMark[] = ['worktree', 'siblings', 'clock'];

/** A mark a session row can show: one of the app's own, or a kind of link's, by the kind's id (`LinkKind.id`). */
export type RowMark = CoreRowMark | (string & {});

export const isCoreRowMark = (mark: string): mark is CoreRowMark => (CORE_ROW_MARKS as readonly string[]).includes(mark);

/** Every mark a row can show as the kinds of link and the plugins' marks stand, each kind's and plugin mark's first, then the app's own, as a section's `hides` names them. */
const rowMarks = (): string[] => [...linkKinds().map((kind) => kind.id), ...markNames(), ...CORE_ROW_MARKS];

/** How a view lays its rows out where it has no sections: by project and group, or flat. */
export type GroupBy = 'project' | 'none';
const GROUP_BYS: readonly GroupBy[] = ['project', 'none'];

/**
 * One section: its id and name, which its heading says, the query that puts a session in it, the order of its rows, and what each row says under its title.
 * `empty` is what it says while it has no rows; `inProject` shows it only while the view shows one project, for a section of what is elsewhere, which the query alone cannot tell from a section with nothing in it.
 * `folds`: its heading folds it; `hides`: the marks its rows leave out, every other mark showing, one added later included.
 */
export interface ViewSection {
  id: string;
  name: string;
  query: string;
  /** The app's sort by its name, or a plugin's by its full name (decision 0392). */
  sort: string;
  lines: RowLines;
  empty?: string;
  inProject?: boolean;
  folds?: boolean;
  hides?: readonly RowMark[];
  /** The section whose rows a `session-view` panel showing the view counts on its icon and beside its title; one section of a view at most. */
  counts?: boolean;
}

/**
 * A view: its id and name, the query every row it holds meets, and how it lays them out; where it shows among the views is the panel's that lists it.
 * With `sections`, a session goes in the first whose query holds, each section in its own order; without, its rows are in `sort`'s order, grouped by `groupBy`, which a view with sections has no use for, and the rows `floats` holds of come first in each group, or in the whole list where it is flat.
 * By project, `nest` draws each session under its head by the nesting in force; `nestUnderParents` is its older name, read as the same.
 */
export type ViewDef = { id: string; name: string; query: string } & ({ groupBy: GroupBy; sort: string; nest?: boolean; nestUnderParents?: boolean; floats?: string; sections?: undefined } | { sections: readonly ViewSection[]; groupBy?: undefined; sort?: undefined; floats?: undefined });

/** Whether `view` nests sessions under their heads, by `nest` or its older name `nestUnderParents`, `nest` winning where both are given. */
export const nests = (view: ViewDef): boolean => view.sections === undefined && (view.nest ?? view.nestUnderParents) === true;

/** One file's object, by its path in the config folder, for the mistakes to name it; `plugin` names the plugin that lists it, for a plugin's view. */
export interface ViewFile {
  name: string;
  json: unknown;
  plugin?: string;
}

/** View files as read: those that parse, and why each other one could not be read, each led by its path. */
export interface ViewFilesRead {
  files: ViewFile[];
  unread: string[];
}

/**
 * The view files `plugin` lists, as read from its folder, ready to be checked with yours: each named by its path in the config folder and its id made the plugin's, `<vendor>/<plugin>/<id>`, so no other plugin's view and none of yours can share it.
 * A file whose id could not follow the plugin's name, not lowercase letters, digits, hyphens and underscores, is left out and named with the files that could not be read.
 */
export function pluginViewFiles(plugin: string, read: ViewFilesRead): ViewFilesRead {
  const at = (name: string): string => `plugins/${plugin}/${name}`;
  const files: ViewFile[] = [];
  const unread = read.unread.map(at);
  for (const { name, json } of read.files) {
    const id = isObject(json) ? json.id : undefined;
    // One with no id at all is left to the view's own check, which names it as it names one of yours.
    if (!isObject(json) || !isText(id)) files.push({ name: at(name), json, plugin });
    else if (ID_PATTERN.test(id)) files.push({ name: at(name), json: { ...json, id: `${plugin}/${id}` }, plugin });
    else unread.push(`${at(name)}: "id" ${JSON.stringify(id)} is not lowercase letters, digits, hyphens and underscores, starting with a letter or digit, which a plugin's view's id has to be, since it follows the plugin's name`);
  }
  return { files, unread };
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const oneOf =
  (values: readonly string[]): FieldCheck =>
  (value) =>
    typeof value === 'string' && values.includes(value) ? null : `is ${JSON.stringify(value)}, not one of ${values.map((one) => `"${one}"`).join(', ')}`;

const text: FieldCheck = (value) => (isText(value) ? null : 'is not text');
const flag: FieldCheck = (value) => (typeof value === 'boolean' ? null : 'is not true or false');
/** A sort's check: the app's own, a plugin's in force, or one of a plugin not in force, which sorts by activity and says so (decision 0392), as a query's name of one holds of nothing (decision 0379). */
const sortCheck =
  (fields: FieldRegistry): FieldCheck =>
  (value) =>
    typeof value === 'string' && (knownSort(value) || outOfForce(value, fields.out) !== null)
      ? null
      : `is ${JSON.stringify(value)}, not one of ${[...Object.keys(SORTS), ...sessionSorts().map((one) => one.name)].map((one) => `"${one}"`).join(', ')}`;

/** A query's check, by the fields it may name: what is wrong with it, said after the field's name, or null for one that reads. */
const queryCheck =
  (fields: FieldRegistry): FieldCheck =>
  (value) => {
    if (typeof value !== 'string') return 'is not text';
    const { problems } = parseQuery(value, fields.fields, fields.formerly, fields.out);
    return problems.length === 0 ? null : `does not read: ${problems.map((problem) => problem.message).join(' ')}`;
  };

/** What a view whose sections count more than once is told: a `session-view` panel counts one section. */
const COUNTS_TWICE = 'two sections say "counts": a panel showing the view counts one';

/** What each field of a section may hold, the same in a view's file and in what `views` changes of a section. */
function sectionChecks(fields: FieldRegistry): Record<string, FieldCheck> {
  return {
    name: text,
    query: queryCheck(fields),
    sort: sortCheck(fields),
    lines: oneOf(ROW_LINES),
    empty: text,
    inProject: flag,
    folds: flag,
    counts: flag,
    // A mark of a plugin not in force hides nothing, as a query's name of one holds of nothing (decision 0379), so a shipped view hiding it reads whether or not that plugin is switched on.
    hides: (value) => {
      const marks = rowMarks();
      return Array.isArray(value) && value.every((mark) => typeof mark === 'string' && (marks.includes(mark) || outOfForce(mark, fields.out) !== null)) ? null : `is not a list of ${marks.map((mark) => `"${mark}"`).join(', ')}`;
    },
  };
}

/** What each field of a view may hold, but its sections, the same in its file and in what `views` changes of it. */
function viewChecks(fields: FieldRegistry): Record<string, FieldCheck> {
  return {
    name: text,
    query: queryCheck(fields),
    groupBy: oneOf(GROUP_BYS),
    sort: sortCheck(fields),
    nest: flag,
    nestUnderParents: flag,
    floats: queryCheck(fields),
  };
}

/** What is wrong with `fields` by `checks`, the first mistake said with its field's name, or null; a field `checks` does not have is a mistake too, so a misspelt one is named rather than ignored. */
function firstProblem(fields: Readonly<Record<string, unknown>>, checks: Readonly<Record<string, FieldCheck>>, what: string): string | null {
  for (const [field, value] of Object.entries(fields)) {
    const check = checks[field];
    if (check === undefined) return `${what} has no "${field}"`;
    const why = check(value, '');
    if (why !== null) return `"${field}" ${why}`;
  }
  return null;
}

/** One section of a file, checked: what is wrong with it, or the section. */
function readSection(json: unknown, fields: FieldRegistry): { problem: string } | { section: ViewSection } {
  if (!isObject(json)) return { problem: 'holds no object' };
  const { id, ...rest } = json;
  if (!isText(id)) return { problem: '"id" is missing or empty' };
  for (const required of ['name', 'query', 'sort', 'lines']) if (rest[required] === undefined) return { problem: `"${id}" has no "${required}"` };
  const problem = firstProblem(rest, sectionChecks(fields), 'a section');
  return problem === null ? { section: { id, ...(rest as Omit<ViewSection, 'id'>) } } : { problem: `"${id}": ${problem}` };
}

/** One view's file, checked: what is wrong with it, or the view. */
function readView(json: unknown, fields: FieldRegistry): { problem: string } | { view: ViewDef } {
  if (!isObject(json)) return { problem: 'holds no object' };
  const { id, sections, ...rest } = json;
  if (!isText(id)) return { problem: '"id" is missing or empty' };
  const laidOut = sections === undefined ? ['groupBy', 'sort'] : [];
  for (const required of ['name', 'query', ...laidOut]) if (rest[required] === undefined) return { problem: `"${required}" is missing` };
  const problem = firstProblem(rest, viewChecks(fields), 'a view');
  if (problem !== null) return { problem };
  const view = { id, ...rest } as ViewDef;
  if (sections === undefined) return { view };
  if (rest.groupBy !== undefined || rest.sort !== undefined || rest.floats !== undefined) return { problem: 'a view with "sections" has no "groupBy", "sort" or "floats": each section has its own order' };
  if (!Array.isArray(sections) || sections.length === 0) return { problem: '"sections" is not a list of one or more sections' };
  const read: ViewSection[] = [];
  for (const one of sections) {
    const section = readSection(one, fields);
    if ('problem' in section) return { problem: `a section ${section.problem}` };
    if (read.some((other) => other.id === section.section.id)) return { problem: `two sections have the id "${section.section.id}"` };
    if (section.section.counts === true && read.some((other) => other.counts === true)) return { problem: COUNTS_TWICE };
    read.push(section.section);
  }
  return { view: { ...view, sections: read } as ViewDef };
}

/** The app's own view, which every session list can show: what the store starts on, before the views in force are known. */
export const FIRST_VIEW = 'everything';

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
/** `views` by id. */
const inOrder = (views: ViewDef[]): ViewDef[] => views.sort((a, b) => compare(a.id, b.id));

/**
 * The views the files hold, checked, their queries by `fields`: a file with a mistake is left out whole and named, as is an id two files share (both left out).
 * In the order of the files, which is a plugin's manifest's for its views.
 */
export function viewsOf(files: readonly ViewFile[], fields: FieldRegistry): { views: ViewDef[]; problems: string[] } {
  const problems: string[] = [];
  const read: { name: string; view: ViewDef }[] = [];
  for (const { name, json } of files) {
    const one = readView(json, fields);
    if ('problem' in one) problems.push(`${name}: ${one.problem}`);
    else read.push({ name, view: one.view });
  }
  const names = new Map<string, string[]>();
  for (const { name, view } of read) names.set(view.id, [...(names.get(view.id) ?? []), name]);
  for (const [id, sharing] of names) if (sharing.length > 1) problems.push(`${sharing.join(', ')}: all have the id "${id}", so none is used`);
  return { views: read.filter(({ view }) => names.get(view.id)!.length === 1).map(({ view }) => view), problems };
}

/**
 * Where each of `views` goes among the views offered where a panel names none of its own, `files` being the files they were read from, in the order they came: the views of the plugins the app ships first, then the app's, by id, then yours in `views/` by id, then the other plugins', by plugin name; a plugin's own in the order its manifest lists them.
 */
function placed(views: readonly ViewDef[], files: readonly ViewFile[], app: ReadonlySet<string>): ViewDef[] {
  const byId = new Map(views.map((view) => [view.id, view]));
  const fromPlugins = new Set(files.flatMap((file) => (file.plugin !== undefined && isObject(file.json) ? [file.json.id] : [])));
  const pluginsViews = (shipped: boolean): ViewDef[] =>
    files
      .filter((file) => file.plugin?.startsWith(`${APP_VENDOR}/`) === shipped)
      .sort((a, b) => compare(a.plugin ?? '', b.plugin ?? ''))
      .flatMap((file) => {
        const view = isObject(file.json) ? byId.get(file.json.id as string) : undefined;
        return view === undefined ? [] : [view];
      });
  const yours = views.filter((view) => !app.has(view.id) && !fromPlugins.has(view.id)).sort((a, b) => compare(a.id, b.id));
  return [...pluginsViews(true), ...inOrder(views.filter((view) => app.has(view.id))), ...yours, ...pluginsViews(false)];
}

/**
 * The views in force, `inForce`, with the view files of yours and of the plugins in force, `files`, placed among them (`placed`), and what is wrong with those, each named by its file: one that does not parse (`unread`), one with a mistake, two sharing an id, and one with an id the app ships, which `views` in settings.json changes instead.
 * `ids` is those that are used, by id, and `plugins` the plugin each of them that a plugin lists comes from.
 */
export function withYourViews(inForce: readonly ViewDef[], files: readonly ViewFile[], unread: readonly string[], fields: FieldRegistry): { views: ViewDef[]; ids: string[]; plugins: Record<string, string>; problems: string[] } {
  const shipped = new Set(inForce.map((view) => view.id));
  const idOf = (file: ViewFile): unknown => (isObject(file.json) ? file.json.id : undefined);
  const taken = files.filter((file) => typeof idOf(file) === 'string' && shipped.has(idOf(file) as string));
  const read = viewsOf(
    files.filter((file) => !taken.includes(file)),
    fields,
  );
  const problems = [...unread, ...read.problems, ...taken.map((file) => `${file.name}: the app ships a view with the id "${String(idOf(file))}"; change that one with "views" in settings.json instead`)];
  const used = new Set(read.views.map((view) => view.id));
  const plugins = Object.fromEntries(files.flatMap((file) => (file.plugin !== undefined && used.has(idOf(file) as string) ? [[idOf(file) as string, file.plugin]] : [])));
  return { views: placed([...inForce, ...read.views], files, shipped), ids: placed(read.views, files, shipped).map((view) => view.id), plugins, problems };
}

/** What `views` in settings.json changes of one view the app or a plugin ships, by its id: any field but its id, and of its sections, by each one's id, any field but the id. */
export type ViewChange = Partial<Omit<ViewDef, 'id' | 'sections'>> & { sections?: Record<string, Partial<Omit<ViewSection, 'id'>>> };

/**
 * `shipped`, the views of the app and of the plugins in force, with `changes`, `views` in settings.json, applied by id, field by field (`overriddenById`), in the order `shipped` has them, the ids of the entries used, and what is wrong with the others, each named by its id.
 * `sections` is changed the same way one level down, by each section's id: a field named replaces the shipped one's, every other stays, so a later version's change to a section left alone still arrives; a section can be changed, not added or taken away.
 * Each entry is used whole or not at all, its sections with it, and the others whatever it holds, as `needsYou`'s are.
 */
export function viewsWithChanges(shipped: readonly ViewDef[], changes: Readonly<Record<string, unknown>>, fields: FieldRegistry): { views: ViewDef[]; used: string[]; problems: string[] } {
  const problems: string[] = [];
  const sectionsChanged = new Map<string, readonly ViewSection[]>();
  const checks = viewChecks(fields);
  const views = shipped.map((view) => ({ ...view, kind: 'view' }));
  const overrides = Object.entries(changes).flatMap(([id, fieldsOf]) => {
    if (!isObject(fieldsOf)) return [{ name: JSON.stringify(id), json: fieldsOf }];
    const { sections, ...rest } = fieldsOf;
    const view = shipped.find((one) => one.id === id);
    if (view?.sections !== undefined && (rest.groupBy !== undefined || rest.sort !== undefined || rest.floats !== undefined)) {
      problems.push(`${JSON.stringify(id)}: a view with sections has no "groupBy", "sort" or "floats" to change`);
      return [];
    }
    if (sections !== undefined && view !== undefined) {
      const changed = sectionsWithChanges(view, sections, fields);
      if ('problem' in changed) {
        problems.push(`${JSON.stringify(id)}: ${changed.problem}`);
        return [];
      }
      sectionsChanged.set(id, changed.sections);
    }
    return [{ name: JSON.stringify(id), json: { ...rest, id } }];
  });
  const applied = overriddenById(views, overrides, { view: checks });
  problems.push(...applied.problems);
  const result = applied.items.map((item) => {
    const view = withoutKind(item) as ViewDef;
    return sectionsChanged.has(view.id) && applied.used.includes(view.id) ? ({ ...view, sections: sectionsChanged.get(view.id) } as ViewDef) : view;
  });
  return { views: result, used: applied.used, problems };
}

/** `item` without the `kind` that `overriddenById` asks of what it changes, which a view and a section do not carry. */
function withoutKind<T extends { kind: string }>(item: T): Omit<T, 'kind'> {
  const copy: Partial<T> = { ...item };
  delete copy.kind;
  return copy as Omit<T, 'kind'>;
}

/** Whether two field values are the same, a list item by item and an object key by key. */
function same(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, at) => same(item, b[at]));
  if (isObject(a) && isObject(b)) return Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((key) => same(a[key], b[key]));
  return a === b;
}

/**
 * By id, the fields of `changes` that give a value other than the shipped view's, an id with none left out; `sections` counts when any section it names is given a field other than the shipped section's.
 * Every field named, for an id the app does not ship or a view made without the shipped ones.
 */
export function changedViewFields(shipped: readonly ViewDef[] | null, changes: Readonly<Record<string, ViewChange>>): Record<string, string[]> {
  return Object.fromEntries(
    Object.entries(changes).flatMap(([id, change]) => {
      const view = shipped?.find((one) => one.id === id);
      const differs = ([field, value]: [string, unknown]): boolean => {
        if (view === undefined) return true;
        if (field !== 'sections') return !same(value, (view as Record<string, unknown>)[field]);
        return isObject(value) && Object.entries(value).some(([sectionId, sectionChange]) => {
          const section = view.sections?.find((one) => one.id === sectionId) as Record<string, unknown> | undefined;
          return section === undefined || !isObject(sectionChange) || Object.entries(sectionChange).some(([key, one]) => !same(one, section[key]));
        });
      };
      const fields = Object.entries(change).filter(differs).map(([field]) => field);
      return fields.length === 0 ? [] : [[id, fields]];
    }),
  );
}

/** A view's sections with `changes` applied by each section's id, or what is wrong with them. */
function sectionsWithChanges(view: ViewDef, changes: unknown, fields: FieldRegistry): { problem: string } | { sections: ViewSection[] } {
  if (view.sections === undefined) return { problem: 'has no sections to change' };
  if (!isObject(changes)) return { problem: '"sections" has to be an object of section ids, each an object of the fields it changes' };
  const overrides = Object.entries(changes).map(([id, fieldsOf]) => ({ name: `section ${JSON.stringify(id)}`, json: isObject(fieldsOf) ? { ...fieldsOf, id } : fieldsOf }));
  const { items, problems } = overriddenById(
    view.sections.map((section) => ({ ...section, kind: 'section' })),
    overrides,
    { section: sectionChecks(fields) },
  );
  if (problems.length > 0) return { problem: problems.join('; ') };
  const sections = items.map((item) => withoutKind(item) as ViewSection);
  if (sections.filter((section) => section.counts === true).length > 1) return { problem: COUNTS_TWICE };
  return { sections };
}
