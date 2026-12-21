import { readMoment, type Comparison } from './moment';
import { notInForceWords, outOfForce, type PluginLeftOut } from '../plugins/settings';

/** One condition of a query: a field's value, or a free word or phrase when `field` is null. */
export interface Term {
  field: string | null;
  comparison: Comparison;
  /** Any of them holds; a comma in the query gives several. */
  values: string[];
  negated: boolean;
  /** Where the term stands in the query's text, its `-` included, end exclusive. */
  from: number;
  to: number;
  /** It names only what a plugin not in force adds, so it holds of no session, and its negation of every one. */
  idle?: true;
}

/** Part of the text that does not read, and why, in words for the person who typed it. */
export interface Problem {
  from: number;
  to: number;
  message: string;
}

/** A parsed query: any part may hold, and a part holds when all its terms do; an empty query is one part without terms, which every session meets. */
export interface Query {
  parts: Term[][];
  problems: Problem[];
  /** What it names of a plugin not in force, which holds of no session, each with why: no problem, since switching a plugin off leaves the query as it was written. */
  idle: Problem[];
}

/** What the parser needs of a field: which values and comparisons read. */
export interface FieldSyntax {
  kind: 'word' | 'moment' | 'text';
  /** For a word field, the values it lists. */
  values?: readonly { value: string }[];
  /** For a word field, the values it takes beyond its list, such as a PR's number. */
  accepts?: (value: string) => boolean;
}

/** The fields a query can name, by name in lower case. */
export type Vocabulary = ReadonlyMap<string, FieldSyntax>;

interface Token {
  text: string;
  from: number;
  to: number;
}

/** The app's own field names, and a plugin's, named `<vendor>/<name>/<id>` with its field's name after a dot where it has one (decision 0375). */
const FIELD_NAME = /^(?:[a-z][a-z.-]*|[a-z0-9][a-z0-9_-]*\/[a-z0-9][a-z0-9_-]*\/[a-z0-9][a-z0-9_-]*(?:\.[a-z0-9][a-z0-9_-]*)?)$/i;
const COMPARISONS: readonly Comparison[] = ['<=', '>=', '<', '>'];

/** The text cut at white space outside quotes, an unclosed quote reported and running to the end. */
function tokensOf(text: string, problems: Problem[]): Token[] {
  const tokens: Token[] = [];
  let at = 0;
  while (at < text.length) {
    if (/\s/.test(text.charAt(at))) {
      at++;
      continue;
    }
    const from = at;
    let quoted = false;
    while (at < text.length && (quoted || !/\s/.test(text.charAt(at)))) {
      if (text.charAt(at) === '"') quoted = !quoted;
      at++;
    }
    if (quoted) problems.push({ from, to: at, message: 'A quote is not closed.' });
    tokens.push({ text: text.slice(from, at), from, to: at });
  }
  return tokens;
}

/** Where a character first stands outside quotes, -1 for nowhere. */
function indexOutsideQuotes(text: string, char: string): number {
  let quoted = false;
  for (let at = 0; at < text.length; at++) {
    if (text.charAt(at) === '"') quoted = !quoted;
    else if (!quoted && text.charAt(at) === char) return at;
  }
  return -1;
}

/** The text cut at each comma outside quotes, each piece without its quotes. */
function valuesOf(text: string): string[] {
  const values: string[] = [];
  let rest = text;
  for (let comma = indexOutsideQuotes(rest, ','); comma !== -1; comma = indexOutsideQuotes(rest, ',')) {
    values.push(rest.slice(0, comma));
    rest = rest.slice(comma + 1);
  }
  values.push(rest);
  return values.map((value) => value.replaceAll('"', ''));
}

const problemAt = (token: Token, message: string): Problem => ({ from: token.from, to: token.to, message });

/** A plugin's names by the bare name each had before names were full, `ticket` for `acme/tickets/ticket` (decision 0375). */
export type Formerly = ReadonlyMap<string, string>;

const NOTHING_FORMERLY: Formerly = new Map();

/** Whether a word field lists `value`, without regard to capitals. */
const lists = (syntax: FieldSyntax, value: string): boolean => syntax.values?.some((listed) => listed.value === value.toLowerCase()) === true;

/** What a problem with a bare name adds: the full name it has now, where `formerly` has one that `known` holds, written with `after` as the bare name was. */
function nowNamed(bare: string, formerly: Formerly, known: (full: string) => boolean, after = ''): string {
  const full = formerly.get(bare.toLowerCase());
  return full !== undefined && known(full) ? `; it is ${full}${after} now` : '';
}

/** Why a value does not read for a field, or null when it does. */
function valueProblem(name: string, syntax: FieldSyntax, comparison: Comparison, values: readonly string[], formerly: Formerly): string | null {
  if (values.some((value) => value === '')) return `${name}: needs a value.`;
  if (comparison !== ':' && syntax.kind !== 'moment') return `${name}: takes no ${comparison}.`;
  if (comparison !== ':' && values.length > 1) return `A ${comparison} takes one value.`;
  for (const value of values) {
    if (syntax.kind === 'moment' && readMoment(value) === null) return `${value} is not a date or a day such as today-7d.`;
    if (syntax.kind === 'word' && !lists(syntax, value) && !syntax.accepts?.(value)) return `${value} is not a value of ${name}:${nowNamed(value, formerly, (full) => lists(syntax, full))}.`;
  }
  return null;
}

/** The plugins not in force, each by its name with why, whose names a query may hold without a problem (decision 0379). */
export type OutOfForce = readonly PluginLeftOut[];

/** Why what `name` names holds of no session: it is of a plugin among `out`; null for a name of none of them. */
function idleWhy(name: string, out: OutOfForce): string | null {
  const plugin = outOfForce(name, out);
  return plugin === null ? null : `it belongs to ${notInForceWords(plugin)}`;
}

/** `term` with the values of `values` that name what a plugin not in force adds left out, holding of no session where every one was, and a line for each left out. */
function withoutIdle(term: Term, out: OutOfForce, idle: Problem[], shown: (value: string) => string): Term {
  const kept: string[] = [];
  for (const value of term.values) {
    const why = idleWhy(value.toLowerCase(), out);
    if (why === null) kept.push(value);
    else idle.push({ from: term.from, to: term.to, message: `${shown(value)} holds of no session: ${why}.` });
  }
  return kept.length === term.values.length ? term : kept.length === 0 ? { ...term, idle: true } : { ...term, values: kept };
}

/** A token as a term, or the problem that keeps it from being one. */
function termOf(token: Token, vocabulary: Vocabulary, formerly: Formerly, out: OutOfForce, idle: Problem[]): Term | Problem {
  if (token.text === '-') return problemAt(token, 'A - needs a term after it.');
  const negated = token.text.startsWith('-');
  const body = negated ? token.text.slice(1) : token.text;
  if (indexOutsideQuotes(body, '(') !== -1 || indexOutsideQuotes(body, ')') !== -1) return problemAt(token, 'Grouping with parentheses is not supported yet.');
  const place = { negated, from: token.from, to: token.to };
  const colon = indexOutsideQuotes(body, ':');
  const name = body.slice(0, Math.max(colon, 0));
  if (!FIELD_NAME.test(name)) {
    const word = body.replaceAll('"', '');
    return word === '' ? problemAt(token, 'An empty phrase finds nothing.') : { field: null, comparison: ':', values: [word], ...place };
  }
  const field = name.toLowerCase();
  const syntax = vocabulary.get(field);
  const rest = body.slice(colon + 1);
  const comparison = COMPARISONS.find((each) => rest.startsWith(each)) ?? ':';
  const values = valuesOf(comparison === ':' ? rest : rest.slice(comparison.length));
  if (!syntax) {
    const why = idleWhy(field, out);
    if (why === null) return problemAt(token, `There is no field ${name}:${nowNamed(field, formerly, (full) => vocabulary.has(full), ':')}.`);
    idle.push({ from: token.from, to: token.to, message: `${name}: holds of no session: ${why}.` });
    return { field, comparison, values, ...place, idle: true };
  }
  // A word field's values of a plugin not in force, such as has: of its kind, are left out before the others are checked.
  const read = syntax.kind === 'word' ? withoutIdle({ field, comparison, values, ...place }, out, idle, (value) => `${name}:${value}`) : { field, comparison, values, ...place };
  if (read.idle) return read;
  const problem = valueProblem(name, syntax, comparison, read.values, formerly);
  return problem === null ? read : problemAt(token, problem);
}

/**
 * The query a text says, in GitHub's search syntax without parentheses: terms side by side must all hold, `AND` says the same, `OR` between terms for either, binding looser than AND, `-` before a term for not, a comma for any of a field's values, quotes around spaces.
 * A word that is no field's name before its colon, such as `12:30`, is a free word.
 * A bare name `formerly` has is a problem that names its full name; a field or a word field's value of a plugin among `out` is no problem but holds of no session, said in `idle`.
 */
export function parseQuery(text: string, vocabulary: Vocabulary, formerly: Formerly = NOTHING_FORMERLY, out: OutOfForce = []): Query {
  const problems: Problem[] = [];
  const idle: Problem[] = [];
  const parts: Term[][] = [[]];
  let partStarted = false;
  let lastOr: Token | null = null;
  for (const token of tokensOf(text, problems)) {
    if (token.text === 'AND') continue;
    if (token.text === 'OR') {
      if (!partStarted) problems.push(problemAt(token, 'OR needs a term on each side.'));
      else parts.push([]);
      partStarted = false;
      lastOr = token;
      continue;
    }
    partStarted = true;
    const read = termOf(token, vocabulary, formerly, out, idle);
    if ('message' in read) problems.push(read);
    else parts[parts.length - 1]?.push(read);
  }
  if (lastOr !== null && !partStarted) problems.push(problemAt(lastOr, 'OR needs a term on each side.'));
  return { parts: parts.filter((part, at) => part.length > 0 || at === 0), problems, idle };
}

/** One term's text with its field's name, and each value the field lists by its full name, as `formerly` names them now. */
function renamedTerm(text: string, vocabulary: Vocabulary, formerly: Formerly): string {
  const sign = text.startsWith('-') ? '-' : '';
  const body = text.slice(sign.length);
  const colon = indexOutsideQuotes(body, ':');
  const name = body.slice(0, Math.max(colon, 0)).toLowerCase();
  if (!FIELD_NAME.test(name)) return text;
  const full = vocabulary.has(name) ? name : formerly.get(name);
  const syntax = full === undefined ? undefined : vocabulary.get(full);
  if (full === undefined || syntax === undefined) return text;
  const values = body.slice(colon + 1).split(',').map((value) => {
    const now = formerly.get(value.toLowerCase());
    return syntax.kind === 'word' && !lists(syntax, value) && now !== undefined && lists(syntax, now) ? now : value;
  });
  return `${sign}${full}:${values.join(',')}`;
}

/** `text` with each bare field name and listed word value `formerly` has written as its full name, every other character as written: for a query kept from before names were full. */
export function renameQuery(text: string, vocabulary: Vocabulary, formerly: Formerly): string {
  let renamed = text;
  for (const token of tokensOf(text, []).reverse()) renamed = `${renamed.slice(0, token.from)}${renamedTerm(token.text, vocabulary, formerly)}${renamed.slice(token.to)}`;
  return renamed;
}
