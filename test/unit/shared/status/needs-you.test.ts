import { describe, it, expect } from 'vitest';
import { firesFor, needsYouRegistry, pluginTypes, typeIsOn, withChanges } from '../../../../src/shared/status/needs-you';

const category = (id: string, order: number, more: object = {}) => ({ name: `${id}.jsonc`, json: { kind: 'category', id, label: id, order, ...more } });
const type = (id: string, cat: string, more: object = {}) => ({ name: `${id}.jsonc`, json: { kind: 'type', id, label: id, category: cat, ...more } });
/** A type that fires per PR the session links, when it starts to be in `state`. */
const prType = (id: string, cat: string, state: string, more: object = {}) => type(id, cat, { of: 'pr', when: `pr.state:${state}`, ...more });

/** What an event type reads as: no link, no query, every role, and the default settling, which it never uses. */
const EVENT = { of: null, when: null, from: null, roles: null, settles: 'stops-matching', says: null } as const;

describe('the needs-you categories and types, checked', () => {
  it('reads categories in their order and types by id, each on unless it says otherwise', () => {
    const { registry, problems } = needsYouRegistry([type('b.two', 'late'), category('late', 20), type('a.one', 'early', { enabled: false }), category('early', 10)]);
    expect(problems).toEqual([]);
    expect(registry.categories).toEqual([
      { id: 'early', label: 'early', order: 10, enabled: true },
      { id: 'late', label: 'late', order: 20, enabled: true },
    ]);
    expect(registry.types).toEqual([
      { id: 'a.one', label: 'a.one', category: 'early', enabled: false, ...EVENT },
      { id: 'b.two', label: 'b.two', category: 'late', enabled: true, ...EVENT },
    ]);
  });

  it('reads a type that fires per link: its kind, its query, the query it must match before, its roles and what settles it', () => {
    const { registry, problems } = needsYouRegistry([category('c', 1), prType('pr.reopened', 'c', 'open', { from: 'pr.state:closed', roles: ['own', 'reviewing'], settles: 'stays' }), prType('pr.conflict', 'c', 'conflict')]);
    expect(problems).toEqual([]);
    expect(registry.types).toEqual([
      { id: 'pr.conflict', label: 'pr.conflict', category: 'c', enabled: true, of: 'pr', when: 'pr.state:conflict', from: null, roles: null, settles: 'stops-matching', says: null },
      { id: 'pr.reopened', label: 'pr.reopened', category: 'c', enabled: true, of: 'pr', when: 'pr.state:open', from: 'pr.state:closed', roles: ['own', 'reviewing'], settles: 'stays', says: null },
    ]);
  });

  it('reads roles of any kind of link, checked against those its kind names where it names any', () => {
    const { registry, problems } = needsYouRegistry([category('c', 1), type('story.done', 'c', { of: 'story', when: 'has:story', roles: ['owner'] })]);
    expect(problems).toEqual([]);
    expect(registry.types[0]?.roles).toEqual(['owner']);
  });

  it('leaves out a type whose fields that fire it per link are missing, misplaced or wrong, and names it', () => {
    const cases: [object, string][] = [
      [{ kind: 'type', id: 'app.reminder', label: 'x', category: 'c', roles: ['own'] }, '"roles" belongs only to a type with "of"'],
      [{ kind: 'type', id: 'app.reminder', label: 'x', category: 'c', when: 'is:pinned' }, '"when" belongs only to a type with "of"'],
      [{ kind: 'type', id: 'app.reminder', label: 'x', category: 'c', settles: 'stays' }, '"settles" belongs only to a type with "of"'],
      [{ kind: 'type', id: 'pr.conflict', label: 'x', category: 'c', of: 'pr' }, '"when" is missing or empty'],
      [{ kind: 'type', id: 'pr.conflict', label: 'x', category: 'c', of: 3, when: 'pr.state:conflict' }, '"of" is not text'],
      [{ kind: 'type', id: 'pr.conflict', label: 'x', category: 'c', of: 'pr', when: 'pr.state:conflict', from: '' }, '"from" is not text'],
      [{ kind: 'type', id: 'pr.conflict', label: 'x', category: 'c', of: 'pr', when: 'pr.state:conflict', settles: 'never' }, '"settles" is "never", not "stops-matching" or "stays"'],
      [{ kind: 'type', id: 'pr.conflict', label: 'x', category: 'c', of: 'pr', when: 'pr.state:conflict', roles: [] }, '"roles" is not a list of one or more of "own", "reviewing", "other"'],
      [{ kind: 'type', id: 'pr.conflict', label: 'x', category: 'c', of: 'pr', when: 'pr.state:conflict', roles: 'own' }, '"roles" is not a list of one or more of "own", "reviewing", "other"'],
      [{ kind: 'type', id: 'pr.conflict', label: 'x', category: 'c', of: 'pr', when: 'pr.state:conflict', roles: ['own', 'author'] }, '"roles" names "author", which is not one of "own", "reviewing", "other"'],
      [{ kind: 'type', id: 'pr.conflict', label: 'x', category: 'c', of: 'pr', when: 'pr.state:conflict', roles: ['own', 'own'] }, '"roles" names a role more than once'],
      [{ kind: 'type', id: 'story.done', label: 'x', category: 'c', of: 'story', when: 'has:story', roles: [''] }, '"roles" is not a list of one or more roles'],
    ];
    // The PR kind names its roles, as the pull-requests plugin declares them; a story names none.
    const rolesOf = (of: string): readonly string[] | null => (of === 'pr' ? ['own', 'reviewing', 'other'] : null);
    for (const [json, problem] of cases) {
      const { registry, problems } = needsYouRegistry([category('c', 1), { name: 'bad.jsonc', json }], rolesOf);
      expect(problems).toEqual([`bad.jsonc: ${problem}`]);
      expect(registry.types).toEqual([]);
    }
  });

  it('orders two categories at the same place by id', () => {
    expect(needsYouRegistry([category('b', 10), category('a', 10)]).registry.categories.map((c) => c.id)).toEqual(['a', 'b']);
  });

  it('leaves out a file with a mistake, whole, and names it', () => {
    const cases: [unknown, string][] = [
      [[], 'holds no object'],
      [{ kind: 'view', id: 'x', label: 'x' }, '"kind" is "view", not "category" or "type"'],
      [{ kind: 'type', id: 'x', label: 'x', category: 'c', icon: 'eye' }, 'a type has no "icon"'],
      [{ kind: 'category', id: 'x', label: 'x', order: 1, category: 'c' }, 'a category has no "category"'],
      [{ kind: 'type', id: ' ', label: 'x', category: 'c' }, '"id" is missing or empty'],
      [{ kind: 'type', id: 'x', category: 'c' }, '"label" is missing or empty'],
      [{ kind: 'type', id: 'x', label: 'x', category: 'c', enabled: 'no' }, '"enabled" is not true or false'],
      [{ kind: 'category', id: 'x', label: 'x', order: '1' }, '"order" is not a number'],
      [{ kind: 'type', id: 'x', label: 'x' }, '"category" is missing or empty'],
    ];
    for (const [json, problem] of cases) {
      const { registry, problems } = needsYouRegistry([category('c', 1), { name: 'bad.jsonc', json }]);
      expect(problems).toEqual([`bad.jsonc: ${problem}`]);
      expect(registry.types).toEqual([]);
      expect(registry.categories.map((c) => c.id)).toEqual(['c']);
    }
  });

  it('uses neither of two files with one id, and names both', () => {
    const { registry, problems } = needsYouRegistry([category('c', 1), type('x', 'c'), { name: 'other.jsonc', json: { kind: 'category', id: 'x', label: 'X', order: 2 } }]);
    expect(problems).toEqual(['x.jsonc, other.jsonc: all have the id "x", so none is used']);
    expect(registry).toEqual({ categories: [{ id: 'c', label: 'c', order: 1, enabled: true }], types: [] });
  });

  it('leaves out a type whose category no file holds', () => {
    const { registry, problems } = needsYouRegistry([type('x', 'nowhere')]);
    expect(problems).toEqual(['x.jsonc: no category has the id "nowhere"']);
    expect(registry.types).toEqual([]);
  });
});

describe('the needs-you categories and types with needsYou applied', () => {
  const registry = needsYouRegistry([category('early', 10), category('late', 20), type('t.one', 'early'), type('t.two', 'late')]).registry;

  it('switches a type or a category off, changes a label, moves a type, and reorders the categories', () => {
    const { registry: read, problems } = withChanges(registry, {
      't.one': { enabled: false, label: 'One' },
      't.two': { category: 'early' },
      late: { order: 5 },
    });
    expect(problems).toEqual([]);
    expect(read.categories.map((c) => c.id)).toEqual(['late', 'early']);
    expect(read.types).toEqual([
      { id: 't.one', label: 'One', category: 'early', enabled: false, ...EVENT },
      { id: 't.two', label: 't.two', category: 'early', enabled: true, ...EVENT },
    ]);
  });

  it('changes the query, the query before, the roles and the settling of a type that fires per link, and names an entry giving them to one that does not', () => {
    const prs = needsYouRegistry([category('early', 10), prType('pr.conflict', 'early', 'conflict', { roles: ['own'] }), type('t.one', 'early')]).registry;
    const { registry: read, problems } = withChanges(prs, {
      'pr.conflict': { when: 'pr.state:conflict -pr.state:draft', from: 'pr.state:open', roles: ['own', 'reviewing'], settles: 'stays' },
      't.one': { roles: ['own'] },
    });
    expect(problems).toEqual(['"t.one": "roles" belongs only to a type with "of"']);
    expect(read.types).toEqual([
      { id: 'pr.conflict', label: 'pr.conflict', category: 'early', enabled: true, of: 'pr', when: 'pr.state:conflict -pr.state:draft', from: 'pr.state:open', roles: ['own', 'reviewing'], settles: 'stays', says: null },
      { id: 't.one', label: 't.one', category: 'early', enabled: true, ...EVENT },
    ]);
  });

  it('names an entry changing what settles a type to something it cannot be, or its query to no text', () => {
    const prs = needsYouRegistry([category('early', 10), prType('pr.conflict', 'early', 'conflict')]).registry;
    expect(withChanges(prs, { 'pr.conflict': { settles: 'never' } }).problems).toEqual(['"pr.conflict": "settles" is "never", not "stops-matching" or "stays"']);
    expect(withChanges(prs, { 'pr.conflict': { when: '' } }).problems).toEqual(['"pr.conflict": "when" is not text']);
    expect(withChanges(prs, { 'pr.conflict': { of: 'story' } }).problems).toEqual(['"pr.conflict": a type has no "of" to change']);
  });

  it('names an entry that moves a type to no category, changes what a kind does not have, holds no object or names no id the app ships, and leaves it unused', () => {
    const { registry: read, problems } = withChanges(registry, {
      't.one': { category: 'nowhere' },
      't.two': { order: 1 },
      early: { label: '' },
      late: true,
      't.three': { enabled: false },
    });
    expect(problems).toEqual([
      '"t.one": "category" is "nowhere", which no category has as its id',
      '"t.two": a type has no "order" to change',
      '"early": "label" is not text',
      '"late": holds no object',
      '"t.three": nothing the app ships has the id "t.three"',
    ]);
    expect(read).toEqual(registry);
  });

  it('says a type marks while it and its category are on, and a type it does not have marks', () => {
    expect(typeIsOn(registry, 't.one')).toBe(true);
    expect(typeIsOn(withChanges(registry, { 't.one': { enabled: false } }).registry, 't.one')).toBe(false);
    expect(typeIsOn(withChanges(registry, { early: { enabled: false } }).registry, 't.one')).toBe(false);
    expect(typeIsOn(registry, 'unknown')).toBe(true);
  });

  it('says a PR’s type fires for the roles it lists, for every role where it lists none, and for no role not known where it lists some', () => {
    const prs = needsYouRegistry([category('early', 10), prType('pr.conflict', 'early', 'conflict', { roles: ['own'] }), prType('pr.merged', 'early', 'merged')]).registry;
    expect(firesFor(prs, 'pr.conflict', 'own')).toBe(true);
    expect(firesFor(prs, 'pr.conflict', 'reviewing')).toBe(false);
    expect(firesFor(prs, 'pr.conflict', null)).toBe(false);
    expect(firesFor(prs, 'pr.merged', 'other')).toBe(true);
    expect(firesFor(prs, 'pr.merged', null)).toBe(true);
    expect(firesFor(prs, 'pr.unknown', 'other')).toBe(true);
  });
});

describe("a plugin's needs-you types", () => {
  /** A plugin of the kind `ticket`, whose links have the roles `owner` and `watcher`, in the app's categories `soon` and `later`, with `app.reminder` taken. */
  const scope = { kinds: ['ticket'], rolesOf: (of: string) => (of === 'ticket' ? ['owner', 'watcher'] : null), categories: new Set(['soon', 'later']), taken: new Set(['app.reminder']) };
  const ticketType = (id: string, more: object = {}) => type(id, 'soon', { of: 'ticket', when: 'ticket.state:blocked', ...more });

  it('reads each type of its own kinds, with what it says changed, in the order of their ids', () => {
    const { types, problems } = pluginTypes([ticketType('ticket.stale', { says: 'gone stale' }), ticketType('ticket.blocked', { roles: ['owner'] })], scope);
    expect(problems).toEqual([]);
    expect(types).toEqual([
      { id: 'ticket.blocked', label: 'ticket.blocked', category: 'soon', enabled: true, of: 'ticket', when: 'ticket.state:blocked', from: null, roles: ['owner'], settles: 'stops-matching', says: null },
      { id: 'ticket.stale', label: 'ticket.stale', category: 'soon', enabled: true, of: 'ticket', when: 'ticket.state:blocked', from: null, roles: null, settles: 'stops-matching', says: 'gone stale' },
    ]);
  });

  it('leaves out a category, a type of another kind or none, one in a category there is not, a taken id, and a role its kind does not have, naming each', () => {
    const { types, problems } = pluginTypes(
      [category('mine', 9), ticketType('ticket.of-pr', { of: 'pr' }), type('ticket.event', 'soon'), ticketType('ticket.nowhere', { category: 'never' }), ticketType('app.reminder'), ticketType('ticket.boss', { roles: ['boss'] })],
      scope,
    );
    expect(types).toEqual([]);
    expect(problems).toEqual([
      'mine.jsonc: a plugin adds types, not categories',
      'ticket.of-pr.jsonc: "of" is "pr", which is no kind of this plugin\'s own',
      'ticket.event.jsonc: "of" is null, which is no kind of this plugin\'s own',
      'ticket.nowhere.jsonc: no category has the id "never"',
      'app.reminder.jsonc: the id "app.reminder" is taken already',
      'ticket.boss.jsonc: "roles" names "boss", which is not one of "owner", "watcher"',
    ]);
  });

  it('names a "says" that is no text, and one on a type without a kind of link', () => {
    expect(pluginTypes([ticketType('ticket.x', { says: 3 })], scope).problems).toEqual(['ticket.x.jsonc: "says" is not text']);
    expect(needsYouRegistry([category('c', 1), type('app.x', 'c', { says: 'x' })]).problems).toEqual(['app.x.jsonc: "says" belongs only to a type with "of"']);
  });
});
