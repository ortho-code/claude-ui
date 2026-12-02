import { prReference } from '../sessions/prs';
import { categoryOf, type NeedsYouRegistry } from '../status/needs-you';
import type { SessionSummary } from '../types';
import { containsIgnoringCase } from './contains';
import type { QueryFacts } from './facts';
import { wordField, type Field, type FieldRegistry, type FieldValue, type WordSource } from './field';
import { atDay, dayOf, readMoment, type Day } from './moment';
import { PR_FIELDS } from './pr-fields';

const settled = (session: SessionSummary, facts: QueryFacts): boolean =>
  session.prs.length > 0 && session.prs.every((pr) => facts.prStates(pr).has('merged') || facts.prStates(pr).has('closed'));

const is = wordField('is', 'where a session stands', {
  working: { words: 'has a tab', holds: (s, f) => f.tabbed(s) },
  running: { words: 'claude runs in its tab', holds: (s, f) => f.running(s) },
  asking: { words: 'asks for you now, as its dot counts it', holds: (s, f) => f.asking(s) },
  finished: { words: 'finished', holds: (s, f) => f.finished(s) },
  'set-aside': { words: 'set aside, with a day or whenever', holds: (s, f) => f.setAside(s) !== undefined },
  pinned: { words: 'pinned', holds: (s, f) => f.pinned(s) },
  worktree: { words: 'shows the worktree mark', holds: (s, f) => f.worktree(s) },
  gone: { words: 'cannot run, its folder is gone', holds: (s, f) => f.gone(s) },
  sibling: { words: 'shares its conversation with other sessions', holds: (s) => s.isSibling },
  parent: { words: 'a parent, the session a piece of work hangs from', holds: (s, f) => f.parent(s) },
  child: { words: 'under a parent, in its piece of work', holds: (s, f) => f.child(s) },
  'ready-to-finish': { words: 'links a PR, and every PR it links is merged or closed', holds: settled, readsPrStatus: true },
});

const has = wordField('has', 'what a session carries', {
  pr: { words: 'links a PR', holds: (s) => s.prs.length > 0 },
  note: { words: 'a note', holds: (s, f) => f.note(s) !== undefined },
  artifact: { words: 'published an artifact', holds: (s) => s.artifacts.length > 0 },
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
  { id: 'note', texts: (s, f) => [f.note(s) ?? ''] },
  { id: 'group', texts: (s, f) => [f.groupName(s) ?? ''] },
  { id: 'pr', texts: (s, f) => s.prs.flatMap((pr) => [prReference(pr), f.prTitle(pr) ?? '']) },
];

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

/** Every field the app has, the needs-you categories and types as they stand among `needs:`'s values. */
export function coreFields(needsYou: NeedsYouRegistry): FieldRegistry {
  const fields: Field[] = [
    is,
    has,
    status,
    needsField(needsYou),
    projectField(),
    textField('group', "its group's name", (s, f) => f.groupName(s)),
    textField('title', 'its title', (s) => s.title),
    momentField('active', 'when it was last active', (s) => Date.parse(s.lastActivity)),
    momentField('kept', 'when Keep last kept it out of the review', (s, f) => f.kept(s)),
    momentField('due', 'when it comes back from being set aside', (s, f) => f.setAside(s)?.due),
    ...PR_FIELDS,
  ];
  return { fields: new Map(fields.map((field) => [field.name, field])), words: WORDS };
}
