import { durationLabel, parseDuration } from '../helpers/durations';
import type { NextBounds } from '../helpers/control-file';
import { fieldsOf, unknownFields } from '../helpers/fields';
import { ID_PATTERN } from '../panels';
import {
  FIELD_FIELDS,
  FILTER_FIELDS,
  KIND_FIELDS,
  LINKS_FIELDS,
  MANIFEST_FIELDS,
  MANIFEST_FORMAT,
  ROLE_FIELDS,
  RULE_FIELDS,
  STANDING_TONES,
  VALUE_FIELDS,
  type FieldValueManifest,
  type KindField,
  type KindManifest,
  type KindRole,
  type LinksPart,
  type PluginManifest,
  type RecordFilter,
  type StandingRule,
  type StandingTone,
} from '@ortho-code/claude-ui-plugin-kit';
import type { Field } from '../query/field';
import { checkKindPage } from './kind-page';
import { bareOf, formerlyOf, fullName } from './full-names';
import { parseQuery } from '../query/parse';
import { pluginKind } from './kinds';
import { checkDeclarations, DECLARABLE, type Declarations } from '../options';
import { checkIcon, checkInside, checkList, checkNames, checkPill, isObject, optionalText, requiredText, type Said } from './manifest-fields';
import { checkMain, checkMarks, checkOpens, checkTokens, checkWindow } from './manifest-window';
import { checkSessionFields } from './session-fields';
import { checkSessionSorts } from './session-sorts';
import { checkHolds } from './holds';
import { checkGroupings } from './groupings';
import { checkNestings } from './nestings';

/**
 * A plugin's `plugin.json`, checked the way a panel type's manifest is: every mistake named, and nothing dropped.
 * A plugin whose manifest is wrong adds nothing, and says why; a field this build does not read is noted rather than refused, so a manifest written for a later build still loads here, and a typo is still seen.
 */

/** The vendor whose plugins the app ships, which a plugin of a person's own cannot be of. */
export const APP_VENDOR = 'claude-ui';

/** Whether `name` is a plugin's name: its vendor's and its own, each lowercase letters, digits, dashes and underscores, joined by a slash, as its folder `plugins/<vendor>/<name>/` gives it. */
function isPluginName(name: string): boolean {
  const parts = name.split('/');
  return parts.length === 2 && parts.every((part) => ID_PATTERN.test(part));
}

/** How often a plugin may run on its own, its `interval` and a run's `next`: at least a minute, since every run of every plugin costs a process. */
export const PLUGIN_INTERVAL: NextBounds = { atLeast: 60_000, atMost: 24 * 3_600_000 };

/** One plugin folder, checked: the manifest when it is sound, and what to say about the folder either way. */
export interface CheckedPlugin {
  name: string;
  dir: string;
  manifest: PluginManifest | null;
  /** What stops the plugin adding anything, one sentence each. */
  problems: string[];
  /** What does not. */
  notes: string[];
}

/** One kind of plugin `plugin`, its own id checked against those of the kinds before it in the plugin, named by its full name. */
function checkKind(raw: unknown, at: string, plugin: string, before: ReadonlySet<string>, said: Said): KindManifest | null {
  if (!isObject(raw)) {
    said.problems.push(`${at} is not an object.`);
    return null;
  }
  const problemsBefore = said.problems.length;
  const field = fieldsOf(raw, KIND_FIELDS);
  const own = requiredText(field('id'), `${at}.id`, said);
  if (own !== null && !ID_PATTERN.test(own)) said.problems.push(`${at}.id ${own} is not lowercase letters, digits, dashes and underscores, starting with a letter or digit.`);
  else if (own !== null && before.has(own)) said.problems.push(`${at}.id ${own} is a kind of this plugin's already; call it something else.`);
  const id = own === null ? null : fullName(plugin, own);
  const icon = checkIcon(field('icon'), at, said);
  const one = requiredText(field('one'), `${at}.one`, said);
  const many = requiredText(field('many'), `${at}.many`, said);
  const how = requiredText(field('how'), `${at}.how`, said);
  const menu = requiredText(field('menu'), `${at}.menu`, said);
  const has = optionalText(field('has'), `${at}.has`, said);
  const pill = checkPill(field('pill'), at, said);
  if (pill !== null && has === null && id !== null) said.problems.push(`${at}.pill needs has, since the pill writes has:${id}.`);
  const inTooltip = field('inTooltip') ?? false;
  if (typeof inTooltip !== 'boolean') said.problems.push(`${at}.inTooltip is not true or false.`);
  const settles = optionalText(field('settles'), `${at}.settles`, said);
  const words = field('words') ?? false;
  if (typeof words !== 'boolean') said.problems.push(`${at}.words is not true or false.`);
  const roles = field('roles') === undefined ? [] : checkNamedList(field('roles'), `${at}.roles`, said, 'value', (entry, place) => checkRole(entry, place, said));
  const fields = field('fields') === undefined ? [] : checkNamedList(field('fields'), `${at}.fields`, said, 'name', (entry, place) => checkField(entry, place, said));
  const page = checkKindPage(field('page'), at);
  said.notes.push(...page.notes);
  for (const other of unknownFields(raw, KIND_FIELDS)) said.notes.push(`${at}: ${other} is not a field this build reads; it is ignored.`);
  if (said.problems.length > problemsBefore || id === null || one === null || many === null || how === null || menu === null) return null;
  const kind: KindManifest = { id, icon, one, many, how, menu, has, pill, inTooltip: inTooltip === true, settles, words: words === true, roles, fields, standing: [], waitsOn: {}, page: page.page };
  const standing = field('standing') === undefined ? [] : checkList(field('standing'), `${at}.standing`, said, (entry, place) => checkRule(entry, place, kind, said));
  const waitsOn = checkWaitsOn(field('waitsOn'), `${at}.waitsOn`, roles, said);
  return said.problems.length > problemsBefore ? null : { ...kind, standing, waitsOn };
}

/** The vocabulary a kind's standing is written in: the kind's own fields, read of one link. */
function standingVocabulary(kind: KindManifest): ReadonlyMap<string, Field> {
  return new Map(pluginKind(kind).fields.map((each) => [each.name.toLowerCase(), each]));
}

/** A name of a kind of another plugin's, `<vendor>/<name>/<id>`, which `adds` gives; one written bare is named with the full name it takes where `requires` names one plugin. */
function checkKindName(value: unknown, at: string, requires: readonly string[], said: Said): string | null {
  const name = requiredText(value, at, said);
  if (name === null) return null;
  const parts = name.split('/');
  if (parts.length === 3 && parts.every((part) => ID_PATTERN.test(part))) return name;
  const like = parts.length === 1 && requires.length === 1 ? `, such as ${fullName(requires[0]!, name)}` : '';
  said.problems.push(`${at} ${name} is not a kind's full name, <vendor>/<name>/<id>${like}.`);
  return null;
}

/** One rule of a kind's standing: its query parsed with the kind's own fields alone, since it is read of one link of the kind and nothing else. */
function checkRule(raw: unknown, at: string, kind: KindManifest, said: Said): StandingRule | null {
  if (!isObject(raw)) {
    said.problems.push(`${at} is not an object.`);
    return null;
  }
  const before = said.problems.length;
  const field = fieldsOf(raw, RULE_FIELDS);
  const when = requiredText(field('when'), `${at}.when`, said);
  if (when !== null) {
    const vocabulary = standingVocabulary(kind);
    const query = parseQuery(when, vocabulary, formerlyOf(vocabulary.keys()));
    for (const problem of query.problems) said.problems.push(`${at}.when: ${problem.message}`);
    if (query.parts.some((part) => part.some((term) => term.field === null))) said.problems.push(`${at}.when names words without a field; a rule reads only ${kind.id}'s own fields.`);
  }
  const words = requiredText(field('words'), `${at}.words`, said);
  const counted = optionalText(field('counted'), `${at}.counted`, said);
  const tone = field('tone');
  if (!(STANDING_TONES as readonly unknown[]).includes(tone)) said.problems.push(`${at}.tone ${JSON.stringify(tone)} is not one of ${STANDING_TONES.join(', ')}.`);
  const type = optionalText(field('type'), `${at}.type`, said);
  if (type !== null && bareOf(type) === null) said.problems.push(`${at}.type ${type} is not a needs-you type's full name, <vendor>/<name>/<id>, such as ${fullName(kind.id.slice(0, kind.id.lastIndexOf('/')), type)}.`);
  for (const other of unknownFields(raw, RULE_FIELDS)) said.notes.push(`${at}: ${other} is not a field this build reads; it is ignored.`);
  if (said.problems.length > before || when === null || words === null) return null;
  return { when, words, counted, tone: tone as StandingTone, type };
}

/** Who a link waits on, by role: each a role the kind declares, each a text. */
function checkWaitsOn(raw: unknown, at: string, roles: readonly KindRole[], said: Said): Record<string, string> {
  if (raw === undefined) return {};
  if (!isObject(raw)) {
    said.problems.push(`${at} is not an object.`);
    return {};
  }
  const waitsOn: Record<string, string> = {};
  for (const [role, words] of Object.entries(raw)) {
    if (!roles.some((each) => each.value === role)) said.problems.push(`${at}.${role} is not a role of the kind.`);
    const text = requiredText(words, `${at}.${role}`, said);
    if (text !== null) waitsOn[role] = text;
  }
  return waitsOn;
}

/** A name a query writes after a field (a role, a field's name, a value): lowercase, as the query reads it. */
function checkName(value: unknown, at: string, said: Said): string | null {
  const name = requiredText(value, at, said);
  if (name !== null && !ID_PATTERN.test(name)) said.problems.push(`${at} ${name} is not lowercase letters, digits, dashes and underscores, starting with a letter or digit.`);
  return name !== null && ID_PATTERN.test(name) ? name : null;
}

function checkRole(raw: unknown, at: string, said: Said): KindRole | null {
  if (!isObject(raw)) {
    said.problems.push(`${at} is not an object.`);
    return null;
  }
  const field = fieldsOf(raw, ROLE_FIELDS);
  const value = checkName(field('value'), `${at}.value`, said);
  const words = requiredText(field('words'), `${at}.words`, said);
  for (const other of unknownFields(raw, ROLE_FIELDS)) said.notes.push(`${at}: ${other} is not a field this build reads; it is ignored.`);
  return value !== null && words !== null ? { value, words } : null;
}

function checkValue(raw: unknown, at: string, said: Said): FieldValueManifest | null {
  if (!isObject(raw)) {
    said.problems.push(`${at} is not an object.`);
    return null;
  }
  const field = fieldsOf(raw, VALUE_FIELDS);
  const value = checkName(field('value'), `${at}.value`, said);
  const words = requiredText(field('words'), `${at}.words`, said);
  const tokens = field('tokens') ?? false;
  if (typeof tokens !== 'boolean') said.problems.push(`${at}.tokens is not true or false.`);
  for (const other of unknownFields(raw, VALUE_FIELDS)) said.notes.push(`${at}: ${other} is not a field this build reads; it is ignored.`);
  return value !== null && words !== null ? { value, words, tokens: tokens === true } : null;
}

function checkField(raw: unknown, at: string, said: Said): KindField | null {
  if (!isObject(raw)) {
    said.problems.push(`${at} is not an object.`);
    return null;
  }
  const field = fieldsOf(raw, FIELD_FIELDS);
  const name = checkName(field('name'), `${at}.name`, said);
  const words = requiredText(field('words'), `${at}.words`, said);
  const values = checkNamedList(field('values'), `${at}.values`, said, 'value', (entry, place) => checkValue(entry, place, said));
  if (Array.isArray(field('values')) && values.length === 0) said.problems.push(`${at}.values is empty: a field takes at least one value.`);
  for (const other of unknownFields(raw, FIELD_FIELDS)) said.notes.push(`${at}: ${other} is not a field this build reads; it is ignored.`);
  return name !== null && words !== null ? { name, words, values } : null;
}

/** A list whose entries each carry a name under `key`, which no two may share, as a query could not tell them apart. */
function checkNamedList<T extends Record<K, string>, K extends string>(raw: unknown, at: string, said: Said, key: K, check: (entry: unknown, at: string) => T | null): T[] {
  const entries = checkList(raw, at, said, check);
  const seen = new Set<string>();
  for (const entry of entries) {
    if (seen.has(entry[key])) said.problems.push(`${at} names ${entry[key]} twice.`);
    seen.add(entry[key]);
  }
  return entries;
}

function checkFilter(raw: unknown, at: string, said: Said): RecordFilter | null {
  if (!isObject(raw)) {
    said.problems.push(`${at} is not an object.`);
    return null;
  }
  const field = fieldsOf(raw, FILTER_FIELDS);
  for (const other of unknownFields(raw, FILTER_FIELDS)) said.notes.push(`${at}: ${other} is not a field this build reads; it is ignored.`);
  const record = field('record');
  const tool = field('tool');
  if ((record === undefined) === (tool === undefined)) {
    said.problems.push(`${at} names neither or both of record and tool; give one.`);
    return null;
  }
  const contains = optionalText(field('contains'), `${at}.contains`, said);
  if (record !== undefined) {
    if (field('results') !== undefined) said.problems.push(`${at}: results is for a tool.`);
    const type = requiredText(record, `${at}.record`, said);
    return type === null ? null : { record: type, ...(contains === null ? {} : { contains }) };
  }
  const name = requiredText(tool, `${at}.tool`, said);
  const results = field('results') ?? false;
  if (typeof results !== 'boolean') said.problems.push(`${at}.results is not true or false.`);
  if (name === null) return null;
  return { tool: name, ...(contains === null ? {} : { contains }), ...(results === true ? { results: true } : {}) };
}

function checkPluginName(value: unknown, at: string, said: Said): string | null {
  const name = requiredText(value, at, said);
  if (name !== null && !isPluginName(name)) said.problems.push(`${at} ${name} is not a plugin's name, its vendor and its own joined by a slash, such as acme/tracker.`);
  return name !== null && isPluginName(name) ? name : null;
}

/**
 * What a layout names a plugin's panel type by after the plugin's name: the folder its entry in `panels` names, the plugin's own folder for `.`.
 * The ONE place a type's name is made from its entry, for the manifest's check and for main's read alike.
 */
export function panelTypeName(entry: string, plugin: string): string {
  const parts = entry.split('/').filter((part) => part !== '' && part !== '.');
  return parts.at(-1) ?? plugin.slice(plugin.indexOf('/') + 1);
}

/** The folders of its panel types, each inside its folder, no two of one name, since a layout names a type by its folder's. */
function checkPanels(raw: unknown, plugin: string, said: Said): string[] {
  const panels = checkNames(raw, 'panels', said, (entry, place) => checkInside(entry, place, said));
  const byName = new Map<string, string>();
  for (const entry of panels) {
    const type = panelTypeName(entry, plugin);
    const before = byName.get(type);
    if (before !== undefined) said.problems.push(`panels ${before} and ${entry} are both named ${type} in the layout; rename one of the folders.`);
    else if (!ID_PATTERN.test(type)) said.problems.push(`panels ${entry} names a folder the layout cannot name a type by: ${type} is not lowercase letters, digits, dashes and underscores.`);
    byName.set(type, entry);
  }
  return panels;
}

/** Whether a script runs on the app's own Node, which every script a plugin runs does: a `.js` or `.mjs` file. */
export const isNodeScript = (script: string): boolean => /\.m?js$/.test(script);

function checkRun(raw: unknown, said: Said): string | null {
  const run = raw === undefined ? null : checkInside(raw, 'links.run', said);
  if (run === null || isNodeScript(run)) return run;
  said.problems.push(`links.run ${run} is not a .js or .mjs file, which every script a plugin runs is, on the app's own Node; start one in another language from such a file.`);
  return null;
}

/** A duration of `links.<name>`, `interval` or `focus`, in ms, within the bounds every plugin run has (`PLUGIN_INTERVAL`); null where left out or not one. */
function checkInterval(raw: unknown, name: string, said: Said): number | null {
  if (raw === undefined || raw === null) return null;
  const ms = typeof raw === 'string' ? parseDuration(raw) : null;
  if (typeof raw !== 'string' || ms === null) said.problems.push(`links.${name} ${JSON.stringify(raw)} is not a duration like 5m or 1h.`);
  else if (ms < PLUGIN_INTERVAL.atLeast) said.problems.push(`links.${name} ${raw} is shorter than the ${durationLabel(PLUGIN_INTERVAL.atLeast)} it can be at the least.`);
  else if (ms > PLUGIN_INTERVAL.atMost) said.problems.push(`links.${name} ${raw} is longer than the ${durationLabel(PLUGIN_INTERVAL.atMost)} it can be at the most.`);
  else return ms;
  return null;
}

/**
 * The links part of plugin `plugin`: its own kinds, each named by its full name; the kinds of required plugins it adds to, by theirs, each of a plugin `requires` names, whose kinds only putting the plugins in force can check; and the script, which a plugin printing links needs and one that only declares kinds may leave out.
 */
function checkLinks(raw: unknown, plugin: string, requires: readonly string[], said: Said): LinksPart | null {
  if (raw === undefined) return null;
  if (!isObject(raw)) {
    said.problems.push('links is not an object.');
    return null;
  }
  const field = fieldsOf(raw, LINKS_FIELDS);
  const owns = new Set<string>();
  const kinds =
    field('kinds') === undefined
      ? []
      : checkList(field('kinds'), 'links.kinds', said, (entry, at) => {
          const kind = checkKind(entry, at, plugin, owns, said);
          if (kind) owns.add(bareOf(kind.id)!);
          return kind;
        });
  const adds = checkNames(field('adds'), 'links.adds', said, (entry, place) => checkKindName(entry, place, requires, said));
  if (adds.length > 0 && requires.length === 0) said.problems.push('links.adds names kinds of other plugins, so requires has to name the plugins they are of.');
  for (const name of adds) {
    const of = name.slice(0, name.lastIndexOf('/'));
    if (requires.length > 0 && !requires.includes(of)) said.problems.push(`links.adds ${name} is a kind of ${of}, which requires does not name.`);
  }
  const declares = Array.isArray(field('kinds')) && (field('kinds') as unknown[]).length > 0;
  const addsAny = Array.isArray(field('adds')) && (field('adds') as unknown[]).length > 0;
  if (!declares && !addsAny) said.problems.push('links has neither kinds nor adds: a plugin with links declares a kind, or adds to one a plugin it requires declares.');
  const records = field('records') === undefined ? [] : checkList(field('records'), 'links.records', said, (entry, at) => checkFilter(entry, at, said));
  const run = checkRun(field('run'), said);
  if (field('run') === undefined) {
    if (adds.length > 0) said.problems.push('links.run is missing: a plugin that adds links to other kinds prints them with its script.');
    if (records.length > 0) said.problems.push('links.records is for a script, and links.run is missing.');
    for (const timed of ['interval', 'focus'] as const) if (field(timed) !== undefined) said.problems.push(`links.${timed} is for a script, and links.run is missing.`);
  }
  const interval = checkInterval(field('interval'), 'interval', said);
  const focus = checkInterval(field('focus'), 'focus', said);
  for (const other of unknownFields(raw, LINKS_FIELDS)) said.notes.push(`links: ${other} is not a field this build reads; it is ignored.`);
  return { kinds, adds, records, run, interval, focus };
}

/** A plugin's own version: three numbers, and what may follow them after a dash or a plus. */
const OWN_VERSION = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.+-]+)?$/;

/** The manifest's `format`, which has to be the one this build reads, and the plugin's own `version`: the version, or null with the problem said. */
function checkVersions(format: unknown, version: unknown, said: Said): string | null {
  // A manifest written while `version` was the format's.
  if (format === undefined && typeof version === 'number') {
    said.problems.push(`version ${version} is what format says now: write "format": ${MANIFEST_FORMAT}, and give version the plugin's own, such as "1.0.0".`);
    return null;
  }
  if (format === undefined) said.problems.push(`format is missing (this build reads ${MANIFEST_FORMAT}).`);
  else if (format !== MANIFEST_FORMAT) said.problems.push(`format ${JSON.stringify(format)} is not one this build reads (it reads ${MANIFEST_FORMAT}).`);
  const own = requiredText(version, 'version', said);
  if (own === null || OWN_VERSION.test(own)) return own;
  said.problems.push(`version ${JSON.stringify(own)} is not three numbers with dots between them, such as "1.0.0".`);
  return null;
}

/** A plugin's declared options: any kind a manifest can declare, each once, under any name an option may have, as a panel type's are. */
const PLUGIN_OPTIONS: Declarations = { list: 'options', one: 'option', kinds: DECLARABLE, kindsFor: 'a manifest can declare', taken: () => null };

/**
 * One plugin folder's manifest, checked.
 * Pure, and tested per rule.
 */
export function checkPluginManifest(name: string, dir: string, json: unknown): CheckedPlugin {
  const at = `plugins/${name}/plugin.json`;
  const said: Said = { problems: [], notes: [] };
  const named = (lines: string[]): string[] => lines.map((line) => `${at}: ${line}`);
  if (!isPluginName(name)) return { name, dir, manifest: null, problems: [`plugins/${name} is not read: a plugin is named after its two folders, plugins/<vendor>/<name>/, and each has to be lowercase letters, digits, dashes and underscores.`], notes: [] };
  if (!isObject(json)) return { name, dir, manifest: null, problems: named(['it is not a JSON object.']), notes: [] };
  const field = fieldsOf(json, MANIFEST_FIELDS);
  const version = checkVersions(field('format'), field('version'), said);
  const title = requiredText(field('title'), 'title', said);
  const description = optionalText(field('description'), 'description', said);
  const author = optionalText(field('author'), 'author', said);
  const requires = checkNames(field('requires'), 'requires', said, (entry, place) => checkPluginName(entry, place, said));
  if (requires.includes(name)) said.problems.push(`requires names ${name}, the plugin itself.`);
  const recommends = checkNames(field('recommends'), 'recommends', said, (entry, place) => checkPluginName(entry, place, said));
  if (recommends.includes(name)) said.problems.push(`recommends names ${name}, the plugin itself.`);
  for (const both of recommends.filter((other) => requires.includes(other))) said.problems.push(`recommends names ${both}, which requires names already.`);
  if (recommends.length > 0 && field('window') === undefined) said.problems.push('recommends needs window: only window code reads what a plugin it recommends offers.');
  const links = checkLinks(field('links'), name, requires, said);
  const needsYou = checkNames(field('needsYou'), 'needsYou', said, (entry, place) => checkInside(entry, place, said));
  const panels = checkPanels(field('panels'), name, said);
  const views = checkNames(field('views'), 'views', said, (entry, place) => checkInside(entry, place, said));
  const window = checkWindow(field('window'), said);
  const opens = checkOpens(field('opens'), field('window') !== undefined, said);
  const main = checkMain(field('main'), field('window') !== undefined, said);
  const tokens = checkTokens(field('tokens'), name, field('window') !== undefined, said);
  const sessionFields = checkSessionFields(field('sessionFields'), field('window') !== undefined, said);
  const sorts = checkSessionSorts(field('sorts'), sessionFields, said);
  const marks = checkMarks(field('marks'), field('window') !== undefined, said);
  const holds = checkHolds(field('holds'), field('window') !== undefined, said);
  const groupings = checkGroupings(field('groupings'), field('window') === undefined ? null : window, said);
  const nestings = checkNestings(field('nestings'), field('window') !== undefined, said);
  if (field('links') === undefined && panels.length === 0 && views.length === 0 && field('window') === undefined) said.problems.push('it adds nothing: give links, panels, views or window.');
  const options = checkDeclarations(field('options'), PLUGIN_OPTIONS);
  said.problems.push(...options.problems);
  said.notes.push(...options.notes);
  for (const other of unknownFields(json, MANIFEST_FIELDS)) said.notes.push(`${other} is not a field this build reads; it is ignored.`);
  const sound = said.problems.length === 0 && version !== null && title !== null;
  return { name, dir, manifest: sound ? { name, version, title, description, author, requires, recommends, links, needsYou, panels, views, options: options.declared, window, opens, main, tokens, sessionFields, sorts, marks, holds, groupings, nestings } : null, problems: named(said.problems), notes: named(said.notes) };
}
