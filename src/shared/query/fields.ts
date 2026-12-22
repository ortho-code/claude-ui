import type { LinkKind } from '../links/link';
import { formerlyOf } from '../plugins/full-names';
import { linkKinds } from '../links/registry';
import { atPointer, isThere, momentAt, sessionFields, type SessionField } from '../plugins/session-fields';
import { categoryOf, type NeedsYouRegistry } from '../status/needs-you';
import type { SessionSummary } from '../types';
import { containsIgnoringCase } from './contains';
import type { QueryFacts } from './facts';
import type { OutOfForce } from './parse';
import { wordField, type Field, type FieldRegistry, type FieldValue, type WordSource, type WordValue } from './field';
import { atDay, dayOf, readMoment, type Day } from './moment';
import { sessionGroupings, type SessionGrouping } from '../plugins/groupings';

/** Ready to finish: at least one link of a kind that counts, and every such link settled. */
function readyToFinish(kinds: readonly LinkKind[]): WordValue {
  const counting = kinds.filter((kind) => kind.settles !== undefined).map((kind) => kind.id);
  return {
    words: kinds.flatMap((kind) => kind.settles ?? []).join(', or ') || 'no kind of link settles',
    holds: (session, facts) => {
      const settling = facts.links(session).filter((link) => counting.includes(link.kind));
      return settling.length > 0 && settling.every((link) => link.state?.settled === true);
    },
    readsStateOf: () => counting,
  };
}

/** The values `kind`, `is` or `has`, the plugins' session fields add, by their full names, each holding where what it reads in the session's part is there. */
const sessionValues = (fields: readonly SessionField[], kind: SessionField['kind']): Record<string, WordValue> =>
  Object.fromEntries(fields.filter((field) => field.kind === kind).map((field): [string, WordValue] => [field.name, { words: field.words, holds: (s, f) => isThere(atPointer(f.sessionData(field.plugin, s), field.from)) }]));

const isField = (kinds: readonly LinkKind[], fields: readonly SessionField[]): Field =>
  wordField('is', 'where a session stands', {
    working: { words: 'has a tab', holds: (s, f) => f.tabbed(s) },
    running: { words: 'claude runs in its tab', holds: (s, f) => f.running(s) },
    asking: { words: 'asks for you now, as its dot counts it', holds: (s, f) => f.asking(s) },
    finished: { words: 'finished', holds: (s, f) => f.finished(s) },
    worktree: { words: 'shows the worktree mark', holds: (s, f) => f.worktree(s) },
    gone: { words: 'cannot run, its folder is gone', holds: (s, f) => f.gone(s) },
    sibling: { words: 'shares its conversation with other sessions', holds: (s) => s.isSibling },
    parent: { words: 'a parent, the session a piece of work hangs from', holds: (s, f) => f.parent(s) },
    child: { words: 'under a parent, in its piece of work', holds: (s, f) => f.child(s) },
    'ready-to-finish': readyToFinish(kinds),
    ...sessionValues(fields, 'is'),
  });

/** `has:`, the kinds of link `has:` names, in the order they were given, then the plugins' session fields. */
const hasField = (kinds: readonly LinkKind[], fields: readonly SessionField[]): Field =>
  wordField('has', 'what a session carries', {
    ...Object.fromEntries(kinds.flatMap(({ id, has }): [string, WordValue][] => (has === null ? [] : [[id, { words: has.words, holds: (s, f) => f.links(s).some((link) => link.kind === id) }]]))),
    ...sessionValues(fields, 'has'),
  });

const status = wordField('status', "what its claude is doing, while it runs", {
  busy: { words: 'working', holds: (s, f) => f.status(s) === 'busy' },
  waiting: { words: 'waiting for you', holds: (s, f) => f.status(s) === 'waiting' },
  ready: { words: 'at its prompt', holds: (s, f) => f.status(s) === 'ready' },
  background: { words: 'working in the background', holds: (s, f) => f.status(s) === 'background' },
});

/** `needs:`, a session that needs you: for any reason, a category's, or one type's, claude's own ask counted as its type. */
function needsField(registry: NeedsYouRegistry): Field {
  const values: FieldValue[] = [
    { value: 'any', words: 'any reason, read ones included' },
    ...registry.categories.map((category) => ({ value: category.id, words: category.label })),
    ...registry.types.map((type) => ({ value: type.id, words: type.label })),
  ];
  return {
    name: 'needs',
    words: 'needs you, by category or type',
    kind: 'word',
    values,
    holds(session, value, _comparison, facts) {
      const ask = facts.claudeAsks(session);
      const types: string[] = [...facts.reasons(session).map((reason) => reason.type), ...(ask === null ? [] : [ask])];
      const wanted = value.toLowerCase();
      if (wanted === 'any') return types.length > 0;
      return types.some((type) => type === wanted || categoryOf(registry, type) === wanted);
    },
  };
}

/** A field of free text that holds where the session's text contains the value, without regard to capitals. */
function textField(name: string, words: string, text: (session: SessionSummary, facts: QueryFacts) => string | undefined): Field {
  return {
    name,
    words,
    kind: 'text',
    holds: (session, value, _comparison, facts) => {
      const own = text(session, facts);
      return own !== undefined && containsIgnoringCase(own, value);
    },
  };
}

/**
 * A field of a moment the session has, holding as the comparison says; a session without that moment holds none.
 * The day a value names is worked out again only when the value or `now` differs from the last asked, so once per evaluation for a field named with one value.
 */
function momentField(name: string, words: string, at: (session: SessionSummary, facts: QueryFacts) => number | null | undefined): Field {
  let last: { value: string; now: number; day: Day | null } | null = null;
  return {
    name,
    words,
    kind: 'moment',
    holds(session, value, comparison, facts) {
      if (last?.value !== value || last.now !== facts.now) {
        const moment = readMoment(value);
        last = { value, now: facts.now, day: moment === null ? null : dayOf(moment, facts.now) };
      }
      const time = at(session, facts);
      return last.day !== null && time !== null && time !== undefined && atDay(time, comparison, last.day);
    },
  };
}

/** The texts free words search, each word in one of them. */
const WORDS: readonly WordSource[] = [
  { id: 'title', texts: (s) => [s.title] },
  { id: 'first-prompt', texts: (s) => [s.firstMessage] },
  { id: 'folder', texts: (s) => [s.cwd] },
  // From its start or its end only, where a short form of it is cut from: anywhere, a short word such as `12` would be in many ids.
  { id: 'id', texts: (s) => [s.id], matches: (text, word) => text.toLowerCase().startsWith(word.toLowerCase()) || text.toLowerCase().endsWith(word.toLowerCase()) },
];

/** The app's texts, then each grouping's group name, then each kind's that searches any, then each session field's that searches its text. */
const wordsOf = (kinds: readonly LinkKind[], fields: readonly SessionField[], groupings: readonly SessionGrouping[]): WordSource[] => [
  ...WORDS,
  ...groupings.map((grouping) => ({ id: grouping.name, texts: (session: SessionSummary, facts: QueryFacts) => [facts.groupName(session, grouping.name) ?? ''] })),
  ...kinds.flatMap((kind) => (kind.words === undefined ? [] : [{ id: kind.id, texts: (session: SessionSummary, facts: QueryFacts) => kind.words?.(session, facts) ?? [] }])),
  ...fields.filter((field) => field.search).map((field) => ({ id: field.name, texts: (session: SessionSummary, facts: QueryFacts) => textsAt(atPointer(facts.sessionData(field.plugin, session), field.from)) })),
];

/** What free words search in a value a session field reads: a text, or a list's texts. */
const textsAt = (value: unknown): string[] => (typeof value === 'string' ? [value] : Array.isArray(value) ? value.filter((each): each is string => typeof each === 'string') : []);

/** The value of `project:` that names the project on show where the query is asked, rather than text in a project's name. */
const CURRENT = 'current';

/** `project:`, a project whose name holds the text, or `current`, the project on show, every project while none is. */
function projectField(): Field {
  const byName = textField('project', "its project's name", (s, f) => f.projectName(s));
  return {
    ...byName,
    values: [{ value: CURRENT, words: 'the project on show' }],
    holds: (session, value, comparison, facts) => (value.toLowerCase() === CURRENT ? facts.current === null || session.repoRoot === facts.current : byName.holds(session, value, comparison, facts)),
  };
}

/** Every field the app has, the needs-you categories and types as they stand among `needs:`'s values, then each registered kind of link's own, with the registered session fields among `is:` and `has:` and the free words. */
export function coreFields(needsYou: NeedsYouRegistry, out: OutOfForce = []): FieldRegistry {
  const kinds = linkKinds();
  const session = sessionFields();
  const groupings = sessionGroupings();
  const fields: Field[] = [
    isField(kinds, session),
    hasField(kinds, session),
    status,
    needsField(needsYou),
    projectField(),
    // Each grouping's, by its full name: the name of the group it puts the session in.
    ...groupings.map((grouping) => textField(grouping.name, `the name of its group, by ${grouping.words}`, (s, f) => f.groupName(s, grouping.name))),
    textField('title', 'its title', (s) => s.title),
    momentField('active', 'when it was last active', (s) => Date.parse(s.lastActivity)),
    ...kinds.flatMap((kind) => kind.fields),
    // A plugin's moment fields, each a field of its own by its full name, read from its part as `active:` reads the last activity.
    ...session.filter((field) => field.kind === 'moment').map((field) => momentField(field.name, field.words, (s, f) => momentAt(atPointer(f.sessionData(field.plugin, s), field.from)))),
  ];
  const named = [...fields.map((field) => field.name), ...fields.flatMap((field) => (field.kind === 'word' ? (field.values ?? []).map((value) => value.value) : []))];
  return { fields: new Map(fields.map((field) => [field.name, field])), words: wordsOf(kinds, session, groupings), formerly: formerlyOf(named), out };
}
