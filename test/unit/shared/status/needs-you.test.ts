import { describe, it, expect } from 'vitest';
import { firesFor, needsYouRegistry, pluginCategories, pluginTypes, typeIsOn, withChanges, withPlaced } from '../../../../src/shared/status/needs-you';

const category = (id: string, order: number, more: object = {}) => ({ name: `${id}.jsonc`, json: { kind: 'category', id, label: id, order, ...more } });
const type = (id: string, cat: string, more: object = {}) => ({ name: `${id}.jsonc`, json: { kind: 'type', id, label: id, category: cat, ...more } });
/** A type that fires per ticket the session links, when it starts to be in `state`. */
const perTicket = (id: string, cat: string, state: string, more: object = {}) => type(id, cat, { of: 'ticket', when: `ticket.state:${state}`, ...more });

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
    const { registry, problems } = needsYouRegistry([category('c', 1), perTicket('ticket.reopened', 'c', 'open', { from: 'ticket.state:done', roles: ['owner', 'watcher'], settles: 'stays' }), perTicket('ticket.blocked', 'c', 'blocked')]);
    expect(problems).toEqual([]);
    expect(registry.types).toEqual([
      { id: 'ticket.blocked', label: 'ticket.blocked', category: 'c', enabled: true, of: 'ticket', when: 'ticket.state:blocked', from: null, roles: null, settles: 'stops-matching', says: null },
      { id: 'ticket.reopened', label: 'ticket.reopened', category: 'c', enabled: true, of: 'ticket', when: 'ticket.state:open', from: 'ticket.state:done', roles: ['owner', 'watcher'], settles: 'stays', says: null },
    ]);
  });

  it('reads roles of any kind of link, checked against those its kind names where it names any', () => {
    const { registry, problems } = needsYouRegistry([category('c', 1), type('story.done', 'c', { of: 'story', when: 'has:story', roles: ['owner'] })]);
    expect(problems).toEqual([]);
    expect(registry.types[0]?.roles).toEqual(['owner']);
  });

  it('leaves out a type whose fields that fire it per link are missing, misplaced or wrong, and names it', () => {
    const cases: [object, string][] = [
      [{ kind: 'type', id: 'app.reminder', label: 'x', category: 'c', roles: ['owner'] }, '"roles" belongs only to a type with "of"'],
      [{ kind: 'type', id: 'app.reminder', label: 'x', category: 'c', when: 'is:pinned' }, '"when" belongs only to a type with "of"'],
      [{ kind: 'type', id: 'app.reminder', label: 'x', category: 'c', settles: 'stays' }, '"settles" belongs only to a type with "of"'],
      [{ kind: 'type', id: 'ticket.blocked', label: 'x', category: 'c', of: 'ticket' }, '"when" is missing or empty'],
      [{ kind: 'type', id: 'ticket.blocked', label: 'x', category: 'c', of: 3, when: 'ticket.state:blocked' }, '"of" is not text'],
      [{ kind: 'type', id: 'ticket.blocked', label: 'x', category: 'c', of: 'ticket', when: 'ticket.state:blocked', from: '' }, '"from" is not text'],
      [{ kind: 'type', id: 'ticket.blocked', label: 'x', category: 'c', of: 'ticket', when: 'ticket.state:blocked', settles: 'never' }, '"settles" is "never", not "stops-matching" or "stays"'],
      [{ kind: 'type', id: 'ticket.blocked', label: 'x', category: 'c', of: 'ticket', when: 'ticket.state:blocked', roles: [] }, '"roles" is not a list of one or more of "owner", "watcher", "reader"'],
      [{ kind: 'type', id: 'ticket.blocked', label: 'x', category: 'c', of: 'ticket', when: 'ticket.state:blocked', roles: 'owner' }, '"roles" is not a list of one or more of "owner", "watcher", "reader"'],
      [{ kind: 'type', id: 'ticket.blocked', label: 'x', category: 'c', of: 'ticket', when: 'ticket.state:blocked', roles: ['owner', 'author'] }, '"roles" names "author", which is not one of "owner", "watcher", "reader"'],
      [{ kind: 'type', id: 'ticket.blocked', label: 'x', category: 'c', of: 'ticket', when: 'ticket.state:blocked', roles: ['owner', 'owner'] }, '"roles" names a role more than once'],
      [{ kind: 'type', id: 'story.done', label: 'x', category: 'c', of: 'story', when: 'has:story', roles: [''] }, '"roles" is not a list of one or more roles'],
    ];
    // The ticket kind names its roles, as its plugin declares them; a story names none.
    const rolesOf = (of: string): readonly string[] | null => (of === 'ticket' ? ['owner', 'watcher', 'reader'] : null);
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
    const tickets = needsYouRegistry([category('early', 10), perTicket('ticket.blocked', 'early', 'blocked', { roles: ['owner'] }), type('t.one', 'early')]).registry;
    const { registry: read, problems } = withChanges(tickets, {
      'ticket.blocked': { when: 'ticket.state:blocked -ticket.state:stale', from: 'ticket.state:open', roles: ['owner', 'watcher'], settles: 'stays' },
      't.one': { roles: ['owner'] },
    });
    expect(problems).toEqual(['"t.one": "roles" belongs only to a type with "of"']);
    expect(read.types).toEqual([
      { id: 't.one', label: 't.one', category: 'early', enabled: true, ...EVENT },
      { id: 'ticket.blocked', label: 'ticket.blocked', category: 'early', enabled: true, of: 'ticket', when: 'ticket.state:blocked -ticket.state:stale', from: 'ticket.state:open', roles: ['owner', 'watcher'], settles: 'stays', says: null },
    ]);
  });

  it('names an entry changing what settles a type to something it cannot be, or its query to no text', () => {
    const tickets = needsYouRegistry([category('early', 10), perTicket('ticket.blocked', 'early', 'blocked')]).registry;
    expect(withChanges(tickets, { 'ticket.blocked': { settles: 'never' } }).problems).toEqual(['"ticket.blocked": "settles" is "never", not "stops-matching" or "stays"']);
    expect(withChanges(tickets, { 'ticket.blocked': { when: '' } }).problems).toEqual(['"ticket.blocked": "when" is not text']);
    expect(withChanges(tickets, { 'ticket.blocked': { of: 'story' } }).problems).toEqual(['"ticket.blocked": a type has no "of" to change']);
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

  it('says a link’s type fires for the roles it lists, for every role where it lists none, and for no role not known where it lists some', () => {
    const tickets = needsYouRegistry([category('early', 10), perTicket('ticket.blocked', 'early', 'blocked', { roles: ['owner'] }), perTicket('ticket.done', 'early', 'done')]).registry;
    expect(firesFor(tickets, 'ticket.blocked', 'owner')).toBe(true);
    expect(firesFor(tickets, 'ticket.blocked', 'watcher')).toBe(false);
    expect(firesFor(tickets, 'ticket.blocked', null)).toBe(false);
    expect(firesFor(tickets, 'ticket.done', 'reader')).toBe(true);
    expect(firesFor(tickets, 'ticket.done', null)).toBe(true);
    expect(firesFor(tickets, 'ticket.unknown', 'reader')).toBe(true);
  });
});

describe("a plugin's needs-you categories", () => {
  it('reads each category in its order, named by the plugin’s full name, leaving its types to pluginTypes', () => {
    const { categories, problems } = pluginCategories([category('later', 50), type('ticket.x', 'later', { of: 'ticket', when: 'ticket.state:blocked' }), category('sooner', 5)], 'acme/tickets');
    expect(problems).toEqual([]);
    expect(categories).toEqual([
      { id: 'acme/tickets/sooner', label: 'sooner', order: 5, enabled: true },
      { id: 'acme/tickets/later', label: 'later', order: 50, enabled: true },
    ]);
  });

  it('takes an id the app or another plugin has, and leaves out one in the plugin twice, one holding a slash, and one with a mistake, naming each', () => {
    const { categories, problems } = pluginCategories([category('finish-up', 5), category('mine', 9), category('mine', 10), category('a/b', 11), { name: 'odd.jsonc', json: { kind: 'category', id: 'odd' } }], 'acme/tickets');
    expect(categories.map((one) => one.id)).toEqual(['acme/tickets/finish-up', 'acme/tickets/mine']);
    expect(problems).toEqual(['mine.jsonc: the id "mine" is taken already', 'a/b.jsonc: the id "a/b" holds a "/", which a plugin\'s own id may not', expect.stringMatching(/^odd\.jsonc: /)]);
  });

  it('are placed among the registry\'s own in their order, two at one place by id, and the registry is itself with nothing to place', () => {
    const registry = { categories: [{ id: 'b', label: 'B', order: 10, enabled: true }], types: [] };
    expect(withPlaced(registry, [{ id: 'a', label: 'A', order: 10, enabled: true }, { id: 'c', label: 'C', order: 5, enabled: true }], []).categories.map((one) => one.id)).toEqual(['c', 'a', 'b']);
    expect(withPlaced(registry, [], [])).toBe(registry);
  });
});

describe("a plugin's needs-you types", () => {
  /** The plugin `acme/tickets`, of the kind `ticket`, whose links have the roles `owner` and `watcher`, in the app's categories `soon` and `later`, and the plugin `acme/board`'s category `review`. */
  const scope = { plugin: 'acme/tickets', kinds: ['ticket'], rolesOf: (of: string) => (of === 'ticket' ? ['owner', 'watcher'] : null), categories: new Set(['soon', 'later', 'acme/board/review']) };
  const ticketType = (id: string, more: object = {}) => type(id, 'soon', { of: 'ticket', when: 'ticket.state:blocked', ...more });

  it('reads each type of its own kinds, named by the plugin’s full name, with what it says changed, in the order of their ids', () => {
    const { types, problems } = pluginTypes([ticketType('ticket.stale', { says: 'gone stale' }), ticketType('ticket.blocked', { roles: ['owner'] })], scope);
    expect(problems).toEqual([]);
    expect(types).toEqual([
      { id: 'acme/tickets/ticket.blocked', label: 'ticket.blocked', category: 'soon', enabled: true, of: 'ticket', when: 'ticket.state:blocked', from: null, roles: ['owner'], settles: 'stops-matching', says: null },
      { id: 'acme/tickets/ticket.stale', label: 'ticket.stale', category: 'soon', enabled: true, of: 'ticket', when: 'ticket.state:blocked', from: null, roles: null, settles: 'stops-matching', says: 'gone stale' },
    ]);
  });

  it('files a type under another plugin’s category by its full name, and takes an id the app has', () => {
    const { types, problems } = pluginTypes([ticketType('app.reminder', { category: 'acme/board/review' })], scope);
    expect(problems).toEqual([]);
    expect(types.map((one) => [one.id, one.category])).toEqual([['acme/tickets/app.reminder', 'acme/board/review']]);
  });

  it('leaves its categories to pluginCategories, and leaves out a type of another kind or none, one in a category there is not, one named twice, one holding a slash, and a role its kind does not have, naming each', () => {
    const { types, problems } = pluginTypes(
      [category('mine', 9), ticketType('ticket.of-story', { of: 'story' }), type('ticket.event', 'soon'), ticketType('ticket.nowhere', { category: 'never' }), ticketType('ticket.twice'), ticketType('ticket.twice'), ticketType('a/b'), ticketType('ticket.boss', { roles: ['boss'] })],
      scope,
    );
    expect(types.map((one) => one.id)).toEqual(['acme/tickets/ticket.twice']);
    expect(problems).toEqual([
      'ticket.of-story.jsonc: "of" is "story", which is no kind of this plugin\'s own',
      'ticket.event.jsonc: "of" is missing, which only a plugin with window code may leave out, since its code marks such a type',
      'ticket.nowhere.jsonc: no category has the id "never"',
      'ticket.twice.jsonc: the id "ticket.twice" is taken already',
      'a/b.jsonc: the id "a/b" holds a "/", which a plugin\'s own id may not',
      'ticket.boss.jsonc: "roles" names "boss", which is not one of "owner", "watcher"',
    ]);
  });

  it('takes a type that names no kind from a plugin with window code, which marks it itself', () => {
    const { types, problems } = pluginTypes([type('ticket.event', 'soon')], { ...scope, marksItself: true });
    expect(problems).toEqual([]);
    expect(types.map((one) => [one.id, one.of])).toEqual([['acme/tickets/ticket.event', null]]);
  });

  it('names the full name to write where "category" names another plugin’s category bare', () => {
    expect(pluginTypes([ticketType('ticket.bare', { category: 'review' })], scope).problems).toEqual(['ticket.bare.jsonc: no category has the id "review"; write its full name, "acme/board/review"']);
  });

  it('names the full name to write where "of" names one of its kinds by the bare name it had before names were full', () => {
    const full = { ...scope, kinds: ['acme/tickets/ticket'], rolesOf: () => null };
    expect(pluginTypes([ticketType('ticket.bare')], full).problems).toEqual(['ticket.bare.jsonc: "of" is "ticket", which is no kind of this plugin\'s own; write its full name, "acme/tickets/ticket"']);
  });

  it('names a "says" that is no text, and one on a type without a kind of link', () => {
    expect(pluginTypes([ticketType('ticket.x', { says: 3 })], scope).problems).toEqual(['ticket.x.jsonc: "says" is not text']);
    expect(needsYouRegistry([category('c', 1), type('app.x', 'c', { says: 'x' })]).problems).toEqual(['app.x.jsonc: "says" belongs only to a type with "of"']);
  });
});
