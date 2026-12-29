import type { OptionDecl } from '@claude-ui/plugin-kit';
import { durationLabel, parseDuration } from './helpers/durations';
import { fieldsOf, unknownFields } from './helpers/fields';

/**
 * OPTIONS A SCRIPT IS GIVEN: declared by what owns the script, a panel type or a plugin, checked against that declaration by one checker, and handed to the script as variables.
 * So one checker serves every declaration — an option cannot be known to the check and not to its owner, and an owner can gain one without the check learning its name.
 * The declaration is also what a form for the file would be built from, if the app ever gets an editor.
 */

/**
 * What an option a manifest declares may be called: the script gets it as `CLAUDE_UI_OPTION_<NAME>`, so the name has to make a variable's.
 * Main holds to it too when it builds the environment (`optionEnv`).
 */
const OPTION_NAME = /^[a-z][a-z0-9_]*$/;


/** What a type declares about its options. */
export interface OptionsDecl {
  name: string;
  /** What owns the options, in the sentences naming it: `type` where left out, a panel type's; `plugin` for a plugin's. */
  owner?: string;
  options: OptionDecl[];
  /** Groups of option names of which EXACTLY ONE must be given. */
  exactlyOne: string[][];
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** "a and b are both given", "a, b and c are all given". */
function doubled(given: string[]): string {
  const list = given.length === 2 ? given.join(' and ') : `${given.slice(0, -1).join(', ')} and ${given.at(-1)}`;
  return `${list} are ${given.length === 2 ? 'both' : 'all'} given; give one.`;
}

/**
 * What the file says wrong about a type's options, before anything is looked up on disk: every problem, not only the first, so one look says all there is to fix.
 * Pure, and tested per rule, including every refusal.
 */
export function optionProblems(options: Record<string, unknown>, decl: OptionsDecl): string[] {
  const problems: string[] = [];
  const known = decl.options.map((option) => option.name);
  for (const name of Object.keys(options)) {
    if (known.includes(name)) continue;
    problems.push(
      known.length === 0
        ? `${name} is not an option: the ${decl.name} ${decl.owner ?? 'type'} takes none.`
        : `${name} is not an option of the ${decl.name} ${decl.owner ?? 'type'} (it has: ${known.join(', ')}).`,
    );
  }
  for (const group of decl.exactlyOne) {
    const given = group.filter((name) => options[name] !== undefined);
    if (given.length === 0) problems.push(`One of ${group.join(' or ')} is required.`);
    else if (given.length > 1) problems.push(doubled(given));
  }
  for (const option of decl.options) {
    const value = options[option.name];
    if (value !== undefined) problems.push(...valueProblems(option, value));
  }
  return problems;
}

/**
 * Everything wrong with one option's value as written, for an entry's options and for each item and field of a list, which it checks by the same rules under its full path, `actions[0].button`; `valueProblem` underneath it is the one check of a single value.
 * A list says every item's problems, not only the first; any other kind has at most one.
 */
function valueProblems(option: OptionDecl, value: unknown): string[] {
  if (option.kind !== 'list') {
    const problem = valueProblem(option, value);
    return problem ? [problem] : [];
  }
  if (!Array.isArray(value)) return [`${option.name} is not an array.`];
  // Leaving the option out is how an entry says none, as it is for a text.
  if (value.length === 0) return [`${option.name} is empty.`];
  const { fields } = option;
  return value.flatMap((item: unknown, index) => {
    const at = `${option.name}[${index}]`;
    if (!fields) return valueProblems({ name: at, kind: 'text' }, item);
    if (!isObject(item)) return [`${at} is not an object.`];
    const known = fields.map((field) => field.name);
    const strangers = Object.keys(item)
      .filter((key) => !known.includes(key))
      .map((key) => `${at}.${key} is not a field of ${option.name} (it has: ${known.join(', ')}).`);
    // A field an item leaves out is the type's to read as it reads an option left out.
    return [...strangers, ...fields.flatMap((field) => (item[field.name] === undefined ? [] : valueProblems({ ...field, name: `${at}.${field.name}` }, item[field.name])))];
  });
}

/**
 * What is wrong with one value of a kind other than `list`, or null: `valueProblems`' check of a single value, and a manifest's default `interval`'s.
 * Nothing on disk is looked at here; a path's target is `checkOptions`' to ask about.
 */
export function valueProblem(option: OptionDecl, value: unknown): string | null {
  if (option.kind === 'on-off') return typeof value === 'boolean' ? null : `${option.name} is not true or false.`;
  if (option.kind === 'number') return typeof value === 'number' && Number.isFinite(value) ? null : `${option.name} is not a number.`;
  if (typeof value !== 'string') return `${option.name} is not a string.`;
  if (value.trim() === '') return `${option.name} is empty.`;
  // Only `~` alone and `~/…` are expanded; `~user` would quietly become a folder named `~user` under the base.
  if (option.kind === 'path' && value.startsWith('~') && value !== '~' && !value.startsWith('~/')) return `${option.name} ${value}: only ~ and ~/… are expanded.`;
  if (option.kind === 'duration') {
    const ms = parseDuration(value);
    if (ms === null) return `${option.name} "${value}" is not a duration like 30s, 5m or 1h.`;
    if (option.atLeast !== undefined && ms < option.atLeast) return `${option.name} ${value} is shorter than the ${durationLabel(option.atLeast)} it can be at the least.`;
    if (option.atMost !== undefined && ms > option.atMost) return `${option.name} ${value} is longer than the ${durationLabel(option.atMost)} it can be at the most.`;
  }
  if (option.kind === 'choice' && !(option.values ?? []).includes(value)) return `${option.name} "${value}" is not one this build has (it has: ${(option.values ?? []).join(', ')}).`;
  return null;
}

/** The fields of an option a manifest declares, a list's field being declared as an option is: the ONE place they are named (see fields.ts), which `docs/panel-types.md` is held to by a test. */
export const OPTION_FIELDS = ['name', 'kind', 'fields', 'values', 'default', 'words'] as const;

/** The kinds a manifest can declare an option of, a panel type's and a plugin's alike; the others are the app's own options'. */
export const DECLARABLE = ['text', 'list', 'on-off', 'number', 'choice'] as const satisfies readonly OptionDecl['kind'][];

/** The kinds a list's field can be in this build: no field is a list, for now, which only this check would have to allow; a list without fields holds texts. */
export const FIELD_KINDS = ['text', 'number'] as const;

/** How a list of declarations is checked: a manifest's `options`, or a list option's `fields`, which the one function checks alike. */
export interface Declarations {
  /** What the list is called, and what one in it is: `options` and `option`, or `fields` and `field`. */
  list: string;
  one: string;
  kinds: readonly string[];
  /** Who it is that the kinds are for, in the sentence for a kind that is not one: "a manifest can declare", "a field can be". */
  kindsFor: string;
  /** Why a name cannot be taken, such as the kind's own options; null when it can. */
  taken: (name: string) => string | null;
}

/** A list option's fields: `text` alone, under any name `OPTION_NAME` allows, the kind's own included, since a field's names are its list's own. */
const FIELDS: Declarations = { list: 'fields', one: 'field', kinds: FIELD_KINDS, kindsFor: 'a field can be', taken: () => null };

/** Declarations, as a manifest gives them: what they are when every one is sound, and what is wrong with them; a list's fields are checked by the same function, their sentences under the option's name. */
export function checkDeclarations(raw: unknown, how: Declarations): { declared: OptionDecl[]; problems: string[]; notes: string[] } {
  const declared: OptionDecl[] = [];
  const problems: string[] = [];
  const notes: string[] = [];
  if (raw === undefined) return { declared, problems, notes };
  if (!Array.isArray(raw)) return { declared, problems: [`${how.list} is not an array.`], notes };
  raw.forEach((entry: unknown, index) => {
    if (!isObject(entry)) {
      problems.push(`${how.list}[${index}] is not an object.`);
      return;
    }
    const field = fieldsOf(entry, OPTION_FIELDS);
    const name = field('name');
    const kind = field('kind');
    if (typeof name !== 'string') {
      problems.push(`${how.list}[${index}] has no name.`);
      return;
    }
    const taken = how.taken(name);
    if (!OPTION_NAME.test(name)) problems.push(`${how.one} "${name}" is not lowercase letters, digits and underscores, starting with a letter.`);
    else if (taken !== null) problems.push(taken);
    else if (declared.some((other) => other.name === name)) problems.push(`${how.one} ${name} is declared twice.`);
    if (kind === undefined) problems.push(`${how.one} ${name} has no kind (it can be: ${how.kinds.join(', ')}).`);
    else if (!how.kinds.includes(kind as string)) problems.push(`${how.one} ${name}: kind ${JSON.stringify(kind)} is not one ${how.kindsFor} in this build (it can: ${how.kinds.join(', ')}).`);
    for (const other of unknownFields(entry, OPTION_FIELDS)) notes.push(`${how.one} ${name}: ${other} is not a field this build reads; it is ignored.`);
    const decl: OptionDecl = { name, kind: DECLARABLE.find((one) => one === kind && how.kinds.includes(one)) ?? 'text' };
    const fields = field('fields');
    if (fields !== undefined) {
      const under = (line: string): string => `${how.one} ${name}: ${line}`;
      if (kind !== 'list') problems.push(under(`fields are for a list; a ${String(kind)} has none.`));
      else if (Array.isArray(fields) && fields.length === 0) problems.push(under('fields is empty; leave it out for a list of texts.'));
      else {
        const checked = checkDeclarations(fields, FIELDS);
        problems.push(...checked.problems.map(under));
        notes.push(...checked.notes.map(under));
        decl.fields = checked.declared;
      }
    }
    const values = field('values');
    if (kind === 'choice' || values !== undefined) {
      const under = (line: string): string => `${how.one} ${name}: ${line}`;
      if (kind !== 'choice') problems.push(under(`values are for a choice; a ${String(kind)} has none.`));
      else if (!Array.isArray(values) || values.length === 0 || values.some((one) => typeof one !== 'string' || one === '')) problems.push(under('values is not a list of the texts it may be.'));
      else if (new Set(values).size !== values.length) problems.push(under('values names one value twice.'));
      else decl.values = values as string[];
    }
    const words = field('words');
    if (words !== undefined) {
      if (typeof words === 'string' && words.trim() !== '') decl.words = words;
      else problems.push(`${how.one} ${name}: words is not text.`);
    }
    const fallback = field('default');
    // An item hands a list's JSON as written, so a field's default would reach no script.
    if (fallback !== undefined && how === FIELDS) problems.push(`${how.one} ${name}: a field has no default; an item that leaves it out leaves it to the script.`);
    else if (fallback === undefined && decl.kind === 'on-off') problems.push(`${how.one} ${name}: an on-off needs a default, true or false.`);
    else if (fallback !== undefined) {
      const wrong = valueProblems({ ...decl, name: 'default' }, fallback);
      problems.push(...wrong.map((line) => `${how.one} ${name}: ${line}`));
      if (wrong.length === 0) decl.default = fallback;
    }
    declared.push(decl);
  });
  return { declared, problems, notes };
}

/**
 * The options `given` that `decl` lets through, each checked on its own (`optionProblems`), so one mistake leaves out that option alone (decided 2026-12-07), and a line for each left out.
 */
export function keptOptions(given: Record<string, unknown>, decl: OptionsDecl): { kept: Record<string, unknown>; problems: string[] } {
  const kept: Record<string, unknown> = {};
  const problems: string[] = [];
  for (const [name, value] of Object.entries(given)) {
    const wrong = optionProblems({ [name]: value }, decl);
    if (wrong.length === 0) kept[name] = value;
    else problems.push(...wrong);
  }
  return { kept, problems };
}

/** Each option `declared` as `kept` gives it, else at its default, left out where it has neither: the values a plugin's window code reads. */
export function optionsAtDefault(declared: readonly OptionDecl[], kept: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(declared.flatMap(({ name, default: fallback }) => {
    const value = kept[name] ?? fallback;
    return value === undefined ? [] : [[name, value]];
  }));
}

/** The options `declared` that `options` gives, each not given at its default where it has one, as the strings variables hold: a text as written, a list as its JSON, an on-off as `true` or `false` and a number as JavaScript writes it. */
export function optionValues(declared: readonly OptionDecl[], options: Record<string, unknown>): Record<string, string> {
  const values: Record<string, string> = {};
  for (const { name, kind, default: fallback } of declared) {
    const value = options[name] ?? fallback;
    if (kind === 'list' && Array.isArray(value)) values[name] = JSON.stringify(value);
    else if (kind === 'on-off' && typeof value === 'boolean') values[name] = String(value);
    else if (kind === 'number' && typeof value === 'number') values[name] = String(value);
    else if (typeof value === 'string') values[name] = value;
  }
  return values;
}

/**
 * Options as `CLAUDE_UI_OPTION_<NAME>`, so a script reads them the way it reads the context.
 * A name that could not make a variable's is left out: the check already refused it, and this is the one place that builds the name.
 */
export function optionEnv(options: Record<string, string>): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [name, value] of Object.entries(options)) {
    if (OPTION_NAME.test(name) && typeof value === 'string') env[`CLAUDE_UI_OPTION_${name.toUpperCase()}`] = value;
  }
  return env;
}
