import { EDITOR_FIELDS, LINK_FIELDS, OPENS_FIELDS, OUTPUT_FIELDS, PLUGIN_VERSION, type PrintedOpens } from '../../shared/plugins/contract';
import type { StoredLink } from '../../shared/plugins/stored-link';
import { fieldsOf } from '../../shared/helpers/fields';

/**
 * What a plugin's run printed, checked: the links per session it names, or the first thing wrong with it.
 * Any mistake refuses the whole output, so a run that printed something wrong keeps the plugin's last links rather than losing some of them, as a panel's broken run keeps its list.
 * A field this build does not read is ignored; an output of another `version` is refused whole.
 * Pure, and tested per rule.
 */

export type CheckedOutput = { sessions: Record<string, StoredLink[]> } | { problem: string };

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** A problem found at a place in the output, thrown to end the check at the first one. */
class OutputProblem extends Error {}

function fail(message: string): never {
  throw new OutputProblem(message);
}

const text = (value: unknown, at: string): string => (typeof value === 'string' && value.trim() !== '' ? value : fail(`${at} is not a text.`));

function checkEditor(raw: unknown, at: string): NonNullable<Extract<PrintedOpens, { url: string }>['editor']> {
  if (!isObject(raw)) fail(`${at} is not an object.`);
  const field = fieldsOf(raw, EDITOR_FIELDS);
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
    return field('editor') === undefined ? { url } : { url, editor: checkEditor(field('editor'), `${at}.editor`) };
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

/** `text`, a run's stdout, checked against the ids of the kinds its plugin adds. */
export function checkLinksOutput(text: string, kinds: readonly string[]): CheckedOutput {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    return { problem: `what it printed does not parse: ${error instanceof Error ? error.message : String(error)}` };
  }
  try {
    if (!isObject(json)) fail('what it printed is not a JSON object.');
    const field = fieldsOf(json, OUTPUT_FIELDS);
    if (field('version') !== PLUGIN_VERSION) fail(`version ${JSON.stringify(field('version'))} is not one this build reads (it reads ${PLUGIN_VERSION}).`);
    const sessions = field('sessions');
    if (!isObject(sessions)) fail('sessions is not an object.');
    return { sessions: Object.fromEntries(Object.entries(sessions).map(([id, links]) => [id, checkSession(links, `sessions.${id}`, kinds)])) };
  } catch (error) {
    if (error instanceof OutputProblem) return { problem: error.message };
    throw error;
  }
}
