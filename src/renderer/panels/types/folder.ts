import { isFixedPath } from '@ortho-code/claude-ui-plugin-kit/internal/shared';
import { CWD_OPTION } from '@ortho-code/claude-ui-plugin-kit/app/helpers/experimental';
import { typeFolder, type PluginTypeReport, type TypeReport } from '../../../shared/panels';
import { isNodeScript } from '../../../shared/plugins/manifest';
import { ICON_NAMES, isIconName } from '../../../shared/helpers/icons';
import { ID_PATTERN, SLUG_RULE } from '../layout';
import { INTERVAL_OPTION, LIST_WATCH_OPTION, WATCH_OPTION } from '../options';
import { checkDeclarations, DECLARABLE, valueProblem } from '../../../shared/options';
import type { OptionDecl, IconName } from '@ortho-code/claude-ui-plugin-kit';
import { fieldsOf, unknownFields } from '../../../shared/helpers/fields';
import { escapes } from '../../../shared/helpers/path-check';
import type { PanelType } from '../contract';
import { goingNote } from '../deprecated';
import { mountCommand } from './command';
import { mountList } from './list';
import { mountWindow } from '../plugins/window-panel';

/**
 * Panel types of a person's own, from the config folder's `panel-types/` and from the folders the plugins in force list in `panels`: a folder each, holding a `panel.json` manifest and the script it runs.
 *
 * THE FOLDER'S NAME IS THE TYPE'S NAME, so the two cannot disagree, and a type is shared by copying its folder.
 * THE KIND DECIDES THE REST: a manifest says what kind of panel it is, and the kind brings its own options and behaviour.
 * This build has three: `list`, a script that prints a list the app draws (list.ts), `command`, a script whose output shows as a `command` panel's does (command.ts), and `window`, a plugin's type its window code draws itself (plugins/window-panel.ts).
 * A manifest is checked the way the layout file is (layout.ts): every mistake named, and nothing dropped.
 * A type whose manifest is wrong is still a type, so every entry of it says what is wrong where the panel would be, rather than reading as a type nobody has.
 * A field this build does not read is NOTED rather than refused, so a manifest written for a later build still runs here, and a typo is still seen.
 */

/** The manifest's `version`: the one shape this build reads. */
const MANIFEST_VERSION = 1;

export const KINDS = ['list', 'command', 'window'] as const;
export type Kind = (typeof KINDS)[number];

/**
 * The fields of `panel.json`: the ONE place they are named (see fields.ts), which `docs/panel-types.md` is held to by a test; an option's are `OPTION_FIELDS`.
 */
export const MANIFEST_FIELDS = ['version', 'kind', 'title', 'icon', 'run', 'interval', 'options', 'bare'] as const;

/** What every type of a kind takes without its manifest declaring it. */
export const KIND_OPTIONS: Record<Kind, OptionDecl[]> = { list: [CWD_OPTION, INTERVAL_OPTION, LIST_WATCH_OPTION], command: [CWD_OPTION, INTERVAL_OPTION, WATCH_OPTION], window: [CWD_OPTION] };

/** The icon a type of each kind has where its manifest names none: a `command` type's the built-in `command` type's. */
const KIND_ICON: Record<Kind, IconName> = { list: 'list', command: 'command', window: 'list' };

/** A manifest as this build reads it, once checked. */
export interface Manifest {
  kind: Kind;
  title: string | null;
  icon: IconName | null;
  /** The script, relative to the type's folder and inside it; null for a `window` type, which runs none. */
  run: string | null;
  /** How often it runs again on its own, unless an entry says otherwise; null for only when shown and on Refresh. */
  interval: string | null;
  /** The options it declares, beyond its kind's own. */
  options: OptionDecl[];
  /** Whether its panel brings its own header, so the layout draws none: a `window` type's choice; false for every other kind. */
  bare: boolean;
}

/** One type folder, checked: the manifest when it is sound, and what to say about the folder either way. */
export interface FolderType {
  name: string;
  dir: string;
  /** Where the folder is, as its mistakes name it: `panel-types/<name>`, or a plugin's `plugins/<vendor>/<plugin>/<path>`. */
  folder: string;
  /** The plugin carrying it, `<vendor>/<plugin>`, whose rules its script runs by: JavaScript on the app's own Node; null for one in `panel-types/`. */
  plugin: string | null;
  manifest: Manifest | null;
  /** What stops the type's panels running, one sentence each, each naming the file. */
  problems: string[];
  /** What does not stop them. */
  notes: string[];
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** The option names a manifest cannot declare: those of the kinds that run a script, of which a `window` type takes `cwd`, the folder its panel looks in. */
const RUN_OPTION_NAMES = [CWD_OPTION.name, INTERVAL_OPTION.name, WATCH_OPTION.name];

/** A manifest's declared options: any kind a manifest can declare, each once, under any name `OPTION_NAME` allows but its kind's own and those of a run. */
function checkOptionList(raw: unknown, kind: Kind | null): { declared: OptionDecl[]; problems: string[]; notes: string[] } {
  const own = [...new Set([...(kind ? KIND_OPTIONS[kind].map((option) => option.name) : []), ...RUN_OPTION_NAMES])];
  return checkDeclarations(raw, {
    list: 'options',
    one: 'option',
    kinds: DECLARABLE,
    kindsFor: 'a manifest can declare',
    taken: (name) => (own.includes(name) ? `option ${name} is the ${kind} kind’s own; call it something else.` : null),
  });
}

/**
 * One type folder's manifest, checked.
 * Pure, and tested per rule.
 */
export function checkManifest(report: TypeReport | PluginTypeReport): FolderType {
  const where = 'plugin' in report ? report.folder : typeFolder(report.name);
  const plugin = 'plugin' in report ? report.plugin : null;
  const at = `${where}/panel.json`;
  const folder = { name: report.name, dir: report.dir, folder: where, plugin, manifest: null, notes: [] };
  if (report.status === 'missing') return { ...folder, problems: [`${where} has no panel.json.`] };
  if (report.status === 'unparsable') return { ...folder, problems: [`${at} does not parse: ${report.error ?? 'it could not be read'}.`] };
  const json = report.json;
  if (!isObject(json)) return { ...folder, problems: [`${at} is not a JSON object.`] };

  const problems: string[] = [];
  const notes: string[] = [];
  const field = fieldsOf(json, MANIFEST_FIELDS);
  const version = field('version');
  if (version === undefined) problems.push(`version is missing (this build reads ${MANIFEST_VERSION}).`);
  else if (version !== MANIFEST_VERSION) problems.push(`version ${JSON.stringify(version)} is not one this build reads (it reads ${MANIFEST_VERSION}).`);

  const rawKind = field('kind');
  let kind: Kind | null = null;
  if (rawKind === undefined) problems.push(`kind is missing (this build has: ${KINDS.join(', ')}).`);
  else if (!KINDS.includes(rawKind as Kind)) problems.push(`kind ${JSON.stringify(rawKind)} is not a kind this build has (it has: ${KINDS.join(', ')}).`);
  else kind = rawKind as Kind;

  const rawTitle = field('title');
  let title: string | null = null;
  if (rawTitle !== undefined && typeof rawTitle !== 'string') problems.push('title is not a string.');
  else if (typeof rawTitle === 'string' && rawTitle.trim() === '') problems.push('title is empty.');
  else if (typeof rawTitle === 'string') title = rawTitle;

  // A wrong icon is cosmetic, as it is on an entry: named, and the kind's own used.
  const rawIcon = field('icon');
  let icon: IconName | null = null;
  if (isIconName(rawIcon)) icon = rawIcon;
  else if (rawIcon !== undefined) {
    notes.push(`icon ${JSON.stringify(rawIcon)} is not an icon this build has (it has: ${ICON_NAMES.join(', ')}); the ${KIND_ICON[kind ?? 'list']} icon is used.`);
  }

  if (kind === 'window' && plugin === null) problems.push('kind window is for a panel type a plugin carries, which its window code draws; move this folder into a plugin.');
  const bare = field('bare') ?? false;
  if (typeof bare !== 'boolean') problems.push('bare is not true or false.');
  else if (bare && kind !== 'window') problems.push('bare is for a type of kind window, which draws its own header.');

  const rawRun = field('run');
  let run: string | null = null;
  if (kind === 'window') {
    if (rawRun !== undefined) problems.push('run is for a list or command type; a window type is drawn by its plugin’s window code.');
  } else if (rawRun === undefined) problems.push('run is missing: the script this type runs, relative to its folder.');
  else if (typeof rawRun !== 'string') problems.push('run is not a string.');
  else if (rawRun.trim() === '') problems.push('run is empty.');
  // Inside the folder, so a type is whole when its folder is copied and nobody's script is reached through somebody else's type.
  else if (isFixedPath(rawRun) || escapes(rawRun)) problems.push(`run ${rawRun} is not inside the type’s folder; give a path relative to it.`);
  else if (plugin !== null && !isNodeScript(rawRun)) problems.push(`run ${rawRun} is not a .js or .mjs file, which every script ${plugin} runs is, on the app’s own Node.`);
  else run = rawRun;

  const interval = field('interval') ?? null;
  const intervalProblem = interval === null ? null : kind === 'window' ? 'interval is for a list or command type, which runs a script.' : valueProblem(INTERVAL_OPTION, interval);
  if (intervalProblem) problems.push(intervalProblem);

  const declared = checkOptionList(field('options'), kind);
  problems.push(...declared.problems);
  notes.push(...declared.notes);

  for (const other of unknownFields(json, MANIFEST_FIELDS)) notes.push(`${other} is not a field this build reads; it is ignored.`);

  const named = (lines: string[]): string[] => lines.map((line) => `${at}: ${line}`);
  return {
    ...folder,
    // A kind and a script are also what an empty problem list promises; asked again so the types say so too.
    manifest: problems.length === 0 && kind !== null && (run !== null || kind === 'window') ? { kind, title, icon, run, interval: interval as string | null, options: declared.declared, bare: bare === true } : null,
    problems: named(problems),
    notes: named(notes),
  };
}

/** What a type was built from, so a manifest edited while the app runs mounts that type's panels afresh. */
function revisionOf(report: TypeReport): string {
  return JSON.stringify([report.status, report.error, report.json]);
}

/** A checked folder as a type the layout can place: its kind's options and its own, and panels mounted by its kind. */
function folderType(folder: FolderType, revision: string): PanelType {
  const { manifest } = folder;
  const type: PanelType = {
    name: folder.name,
    icon: manifest?.icon ?? KIND_ICON[manifest?.kind ?? 'list'],
    // Null lets the layout fall back to the entry's id.
    defaultTitle: () => manifest?.title ?? null,
    options: manifest ? [...KIND_OPTIONS[manifest.kind], ...manifest.options] : [],
    exactlyOne: [],
    revision,
    ...(manifest?.bare ? { bare: true } : {}),
    // A type whose manifest is not sound has no kind: its panel says why as a list's does, never running.
    mount: (slot, host) => (manifest?.kind === 'command' ? mountCommand(slot, host, type, folder) : manifest?.kind === 'window' ? mountWindow(slot, host, type, folder.plugin, folder.problems) : mountList(slot, host, type, folder)),
  };
  return type;
}

/**
 * Every type there is for one read of the config folder: the built-ins, each type folder as a type of the same name, and each type a plugin in force lists, by its full name.
 * A folder that cannot be a type at all is not read, and said so in `notes`, which go under the whole layout since no single entry is where it went wrong; a plugin's type's folder name was checked with its plugin's manifest, and its full name, holding slashes, meets no built-in's.
 */
export function folderTypes(reports: TypeReport[], builtins: Record<string, PanelType>, pluginReports: readonly PluginTypeReport[] = []): { types: Record<string, PanelType>; notes: string[] } {
  const types: Record<string, PanelType> = { ...builtins };
  const notes: string[] = [];
  for (const report of reports) {
    if (!ID_PATTERN.test(report.name)) {
      notes.push(`${typeFolder(report.name)} is not read: a type is named after its folder, and the name has to be ${SLUG_RULE}.`);
    } else if (Object.hasOwn(builtins, report.name)) {
      notes.push(`${typeFolder(report.name)} is not read: ${report.name} is a type the app has built in.`);
    } else types[report.name] = folderType(checkManifest(report), revisionOf(report));
  }
  const deprecated = reports.filter((report) => Object.hasOwn(types, report.name) && !Object.hasOwn(builtins, report.name)).map((report) => report.name);
  // Once for them all, while that folder is read.
  if (deprecated.length > 0) notes.push(goingNote('panel-types/', 'panels', deprecated));
  for (const report of pluginReports) types[report.name] = folderType(checkManifest(report), revisionOf(report));
  return { types, notes };
}
