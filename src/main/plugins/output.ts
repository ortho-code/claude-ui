import { DETAIL_FIELDS, OPENS_PAGE_FIELDS, KNOWN_FIELDS, type DetailLine, LINK_FIELDS, OPENS_FIELDS, OUTPUT_FIELDS, LINKS_FORMAT, TOKENS_FIELDS, type FactValue, type KindField, type KindManifest, type KnownLink, type PrintedOpens } from '@ortho-code/claude-ui-plugin-kit';
import type { StoredLink } from '../../shared/plugins/stored-link';
import { fieldsOf } from '../../shared/helpers/fields';

/**
 * What a plugin's run printed, checked: the links per session it names, or the first thing wrong with it.
 * Any mistake refuses the whole output, so a run that printed something wrong keeps the plugin's last links rather than losing some of them, as a panel's broken run keeps its list.
 * A field this build does not read is ignored; an output of another `format`, or of none, is refused whole.
 * Pure, and tested per rule.
 */

/** A sound output, or what is wrong with it (`refused`); a sound one's `problem` is the plugin's own, why what it knows cannot be told now. */
export type CheckedOutput = { sessions: Record<string, StoredLink[]>; known: Record<string, Record<string, KnownLink | null>>; problem: string | null } | { refused: string };

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** A problem found at a place in the output, thrown to end the check at the first one. */
class OutputProblem extends Error {}

function fail(message: string): never {
  throw new OutputProblem(message);
}

const text = (value: unknown, at: string): string => (typeof value === 'string' && value.trim() !== '' ? value : fail(`${at} is not a text.`));

function checkPage(raw: unknown, at: string): NonNullable<Extract<PrintedOpens, { url: string }>['page']> {
  if (!isObject(raw)) fail(`${at} is not an object.`);
  const field = fieldsOf(raw, OPENS_PAGE_FIELDS);
  const seq = field('seq') ?? null;
  if (seq !== null && typeof seq !== 'number') fail(`${at}.seq is not a number or null.`);
  // When it was published, as the transcript says; empty where it says nothing.
  const when = field('at');
  if (typeof when !== 'string') fail(`${at}.at is not a text.`);
  return { source: text(field('source'), `${at}.source`), at: when, title: text(field('title'), `${at}.title`), seq };
}

function checkOpens(raw: unknown, at: string): PrintedOpens {
  if (!isObject(raw)) fail(`${at} is not an object.`);
  const field = fieldsOf(raw, OPENS_FIELDS);
  if ((field('url') === undefined) === (field('file') === undefined)) fail(`${at} names neither or both of url and file; give one.`);
  if (field('url') !== undefined) {
    const url = text(field('url'), `${at}.url`);
    return field('page') === undefined ? { url } : { url, page: checkPage(field('page'), `${at}.page`) };
  }
  const file = text(field('file'), `${at}.file`);
  const line = field('line');
  if (line === undefined) return { file };
  return Number.isInteger(line) && (line as number) > 0 ? { file, line: line as number } : fail(`${at}.line is not a line number.`);
}

function optional<T>(value: unknown, at: string, is: (value: unknown) => value is T, what: string, fallback: T): T {
  if (value === undefined) return fallback;
  return is(value) ? value : fail(`${at} is not ${what}.`);
}

const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';
const isTextOrNull = (value: unknown): value is string | null => value === null || typeof value === 'string';
const isBooleanOrNull = (value: unknown): value is boolean | null => value === null || typeof value === 'boolean';
const isTexts = (value: unknown): value is string[] => Array.isArray(value) && value.every((line) => typeof line === 'string');

function checkLink(raw: unknown, at: string, kinds: readonly string[]): StoredLink {
  if (!isObject(raw)) fail(`${at} is not an object.`);
  const field = fieldsOf(raw, LINK_FIELDS);
  const named = field('kind');
  let kind: string;
  if (named === undefined) kind = kinds.length === 1 ? kinds[0]! : fail(`${at}.kind is missing: this plugin adds ${kinds.join(', ')}.`);
  else if (typeof named === 'string' && kinds.includes(named)) kind = named;
  else kind = fail(`${at}.kind ${JSON.stringify(named)} is not a kind this plugin adds (it adds: ${kinds.join(', ')}).`);
  return {
    kind,
    key: text(field('key'), `${at}.key`),
    label: text(field('label'), `${at}.label`),
    details: optional(field('details'), `${at}.details`, isTexts, 'a list of texts', []),
    muted: optional(field('muted'), `${at}.muted`, isBoolean, 'true or false', false),
    opens: checkOpens(field('opens'), `${at}.opens`),
    role: optional(field('role'), `${at}.role`, isTextOrNull, 'a text or null', null),
    settled: optional(field('settled'), `${at}.settled`, isBooleanOrNull, 'true, false or null', null),
  };
}

function checkSession(raw: unknown, at: string, kinds: readonly string[]): StoredLink[] {
  if (!Array.isArray(raw)) fail(`${at} is not an array.`);
  const links = raw.map((link: unknown, index) => checkLink(link, `${at}[${index}]`, kinds));
  const seen = new Set<string>();
  for (const link of links) {
    const id = `${link.kind}\n${link.key}`;
    if (seen.has(id)) fail(`${at} has two ${link.kind} links keyed ${link.key}.`);
    seen.add(id);
  }
  return links;
}

function checkFactValue(raw: unknown, at: string, field: KindField): FactValue {
  const named = typeof raw === 'string' ? raw : isObject(raw) ? fieldsOf(raw, TOKENS_FIELDS)('value') : undefined;
  const declared = field.values.find((each) => each.value === named);
  if (declared === undefined) return fail(`${at} ${JSON.stringify(named ?? raw)} is not a value of ${field.name} (it takes: ${field.values.map((each) => each.value).join(', ')}).`);
  if (typeof raw === 'string') return raw;
  if (!declared.tokens) fail(`${at}: ${declared.value} takes no tokens.`);
  const tokens = fieldsOf(raw as Record<string, unknown>, TOKENS_FIELDS)('tokens');
  if (tokens !== null && !isTexts(tokens)) fail(`${at}.tokens is not a list of texts or null.`);
  return { value: declared.value, tokens };
}

/** Each field's values, checked against the kind's fields: `facts` holds values with tokens, `untold` plain values. */
function checkValues<T>(raw: unknown, at: string, kind: KindManifest, check: (value: unknown, at: string, field: KindField) => T): Record<string, T[]> {
  if (!isObject(raw)) fail(`${at} is not an object.`);
  return Object.fromEntries(
    Object.entries(raw).map(([name, values]) => {
      const field = kind.fields.find((each) => each.name === name) ?? fail(`${at}.${name} is not a field of ${kind.id} (it has: ${kind.fields.map((each) => each.name).join(', ') || 'none'}).`);
      if (!Array.isArray(values)) fail(`${at}.${name} is not an array.`);
      return [name, values.map((value: unknown, index) => check(value, `${at}.${name}[${index}]`, field))];
    }),
  );
}

/** A moment as the app writes it under a link: a time it can read. */
const moment = (value: unknown, at: string): string => (typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : fail(`${at} is not a time.`));

/** The lines under a link: each a text, a text with a moment, or the standing's place with a moment where given. */
function checkDetails(raw: unknown, at: string): DetailLine[] {
  if (!Array.isArray(raw)) fail(`${at} is not a list.`);
  return raw.map((line: unknown, index): DetailLine => {
    const place = `${at}[${index}]`;
    if (typeof line === 'string') return line;
    if (!isObject(line)) return fail(`${place} is not a text or an object.`);
    const field = fieldsOf(line, DETAIL_FIELDS);
    if (field('standing') !== undefined) {
      if (field('standing') !== true || field('text') !== undefined) fail(`${place} gives the standing's place as standing: true, without text.`);
      return field('at') === undefined ? { standing: true } : { standing: true, at: moment(field('at'), `${place}.at`) };
    }
    return { text: text(field('text'), `${place}.text`), at: moment(field('at'), `${place}.at`) };
  });
}

function checkKnownLink(raw: unknown, at: string, kind: KindManifest): KnownLink {
  if (!isObject(raw)) fail(`${at} is not an object.`);
  const field = fieldsOf(raw, KNOWN_FIELDS);
  const known: KnownLink = {};
  if (field('label') !== undefined) known.label = text(field('label'), `${at}.label`);
  if (field('details') !== undefined) known.details = checkDetails(field('details'), `${at}.details`);
  if (field('role') !== undefined) {
    const role = optional(field('role'), `${at}.role`, isTextOrNull, 'a text or null', null);
    if (role !== null && kind.roles.length > 0 && !kind.roles.some((each) => each.value === role)) fail(`${at}.role ${role} is not a role of ${kind.id} (it has: ${kind.roles.map((each) => each.value).join(', ')}).`);
    known.role = role;
  }
  if (field('settled') !== undefined) known.settled = optional(field('settled'), `${at}.settled`, isBooleanOrNull, 'true, false or null', null);
  if (field('names') !== undefined) known.names = optional(field('names'), `${at}.names`, isTexts, 'a list of texts', []);
  if (field('facts') !== undefined) known.facts = checkValues(field('facts'), `${at}.facts`, kind, checkFactValue);
  if (field('untold') !== undefined) known.untold = checkValues(field('untold'), `${at}.untold`, kind, (value, place, of) => (typeof value === 'string' ? checkFactValue(value, place, of) : fail(`${place} is not a text.`)) as string);
  return known;
}

/** What is known of the links by kind and key, each kind one this plugin adds; a key given null is forgotten. */
function checkKnown(raw: unknown, kinds: readonly KindManifest[]): Record<string, Record<string, KnownLink | null>> {
  if (raw === undefined) return {};
  if (!isObject(raw)) fail('known is not an object.');
  return Object.fromEntries(
    Object.entries(raw).map(([id, byKey]) => {
      const kind = kinds.find((each) => each.id === id) ?? fail(`known.${id} is not a kind this plugin adds (it adds: ${kinds.map((each) => each.id).join(', ')}).`);
      if (!isObject(byKey)) fail(`known.${id} is not an object.`);
      return [id, Object.fromEntries(Object.entries(byKey).map(([key, known]) => [key, known === null ? null : checkKnownLink(known, `known.${id}.${key}`, kind)]))];
    }),
  );
}

/** The output's `format`, which has to be the one this build reads. */
function checkFormat(format: unknown, version: unknown): void {
  if (format === LINKS_FORMAT) return;
  // A script written while the number was given as `version`.
  if (format === undefined && version !== undefined) fail(`version is format now: print "format": ${LINKS_FORMAT} in its place.`);
  if (format === undefined) fail(`format is missing (this build reads ${LINKS_FORMAT}).`);
  fail(`format ${JSON.stringify(format)} is not one this build reads (it reads ${LINKS_FORMAT}).`);
}

/** `text`, a run's stdout, checked against the kinds its plugin adds. */
export function checkLinksOutput(text: string, kindManifests: readonly KindManifest[]): CheckedOutput {
  const kinds = kindManifests.map((kind) => kind.id);
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    return { refused: `what it printed does not parse: ${error instanceof Error ? error.message : String(error)}` };
  }
  try {
    if (!isObject(json)) fail('what it printed is not a JSON object.');
    const field = fieldsOf(json, OUTPUT_FIELDS);
    checkFormat(field('format'), json.version);
    const sessions = field('sessions');
    if (!isObject(sessions)) fail('sessions is not an object.');
    const problem = optional(field('problem'), 'problem', isTextOrNull, 'a text or null', null);
    return {
      sessions: Object.fromEntries(Object.entries(sessions).map(([id, links]) => [id, checkSession(links, `sessions.${id}`, kinds)])),
      known: checkKnown(field('known'), kindManifests),
      problem: problem?.trim() === '' ? null : problem,
    };
  } catch (error) {
    if (error instanceof OutputProblem) return { refused: error.message };
    throw error;
  }
}
