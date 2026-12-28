import { afterEach, describe, expect, it } from 'vitest';
import { checkPluginManifest } from '../../../../src/shared/plugins/manifest';
import { atPointer, registerSessionFields, sessionFieldOf } from '../../../../src/shared/plugins/session-fields';
import { matches } from '../../../../src/shared/query/evaluate';
import { coreFields } from '../../../../src/shared/query/fields';
import { parseQuery } from '../../../../src/shared/query/parse';
import { viewsOf } from '../../../../src/shared/views/view';
import { ticketsNeedsYou } from '../../../tickets';
import { session } from '../../renderer/fixtures';
import { facts } from '../query/facts';

const AT = 'plugins/acme/jotter/plugin.json: ';
const WINDOW = { entry: 'window.js', api: '1.4' };
const JOT = { id: 'jot', kind: 'has' as const, words: 'a jot', from: '/text', search: true, icon: 'book', pill: { words: 'Jotted', tooltip: 'Show only sessions with a jot' } };

const check = (sessionFields: unknown, window: unknown = WINDOW) => checkPluginManifest('acme/jotter', '/plugins/acme/jotter', { format: 1, version: '1.0.0', title: 'Jotter', window, sessionFields });

afterEach(() => registerSessionFields([]));

describe("a plugin's sessionFields", () => {
  it('reads each field by its own id, and names it by its full name', () => {
    const read = check([JOT, { id: 'seen', kind: 'is', words: 'seen' }]);
    expect(read.problems).toEqual([]);
    expect(read.manifest?.sessionFields).toEqual([{ ...JOT }, { id: 'seen', kind: 'is', words: 'seen', from: '', search: false, pill: null, icon: 'list' }]);
    expect(sessionFieldOf('acme/jotter', read.manifest!.sessionFields[0]).name).toBe('acme/jotter/jot');
  });

  it('names each mistake, and a field with one is not read', () => {
    expect(check([{ ...JOT, id: 'Bad Id' }]).problems).toEqual([`${AT}sessionFields[0].id "Bad Id" is not lowercase letters, digits, hyphens and underscores.`]);
    expect(check([JOT, JOT]).problems).toEqual([`${AT}sessionFields[1].id jot is another session field's of the plugin.`]);
    expect(check([{ ...JOT, kind: 'text' }]).problems).toEqual([`${AT}sessionFields[0].kind "text" is not one this build has (it has is, has, moment).`]);
    expect(check([{ ...JOT, words: undefined }]).problems).toEqual([`${AT}sessionFields[0].words is missing.`]);
    expect(check([{ ...JOT, from: 'text' }]).problems).toEqual([`${AT}sessionFields[0].from "text" is not a JSON Pointer into the session's part, such as "/text", or "" for the whole part.`]);
    expect(check([{ ...JOT, search: 'yes' }]).problems).toEqual([`${AT}sessionFields[0].search is not true or false.`]);
    expect(check({}).problems).toEqual([`${AT}sessionFields is not an array.`]);
  });

  it('notes an icon this build does not have, and draws its pill with the list icon', () => {
    const read = check([{ ...JOT, icon: 'unicorn' }]);
    expect(read.problems).toEqual([]);
    expect(read.notes).toEqual([expect.stringContaining(`${AT}sessionFields[0].icon "unicorn" is not an icon this build has`)]);
    expect(read.manifest?.sessionFields[0]?.icon).toBe('list');
  });

  it('needs window, since only window code keeps the part they read', () => {
    expect(checkPluginManifest('acme/jotter', '/p', { format: 1, version: '1.0.0', title: 'Jotter', views: ['v.jsonc'], sessionFields: [JOT] }).problems).toEqual([`${AT}sessionFields needs window: only window code keeps the part beside each session they read.`]);
  });
});

describe('a JSON Pointer into a part', () => {
  it('names the whole part, a key, a key within, a list item, and a key holding / or ~', () => {
    const part = { text: 'x', deep: { list: ['a', 'b'] }, 'a/b': 1, 'c~d': 2 };
    expect(atPointer(part, '')).toBe(part);
    expect(atPointer(part, '/text')).toBe('x');
    expect(atPointer(part, '/deep/list/1')).toBe('b');
    expect(atPointer(part, '/a~1b')).toBe(1);
    expect(atPointer(part, '/c~0d')).toBe(2);
  });

  it('names nothing past a value that has no keys, a key that is not there, or a list index that is not a number', () => {
    expect(atPointer({ text: 'x' }, '/text/more')).toBeUndefined();
    expect(atPointer({ text: 'x' }, '/other')).toBeUndefined();
    expect(atPointer({ list: ['a'] }, '/list/first')).toBeUndefined();
    expect(atPointer(undefined, '/text')).toBeUndefined();
  });
});

describe('a session field in a query', () => {
  const a = session({ id: 'a', title: 'a' });
  const b = session({ id: 'b', title: 'b' });
  const c = session({ id: 'c', title: 'c' });
  const parts: Record<string, unknown> = { a: { text: 'waiting on design' }, b: { text: '' } };
  const known = facts({ sessionData: (plugin, s) => (plugin === 'acme/jotter' ? parts[s.id] : undefined) });
  const found = (text: string): string[] => {
    const fields = coreFields(ticketsNeedsYou());
    const query = parseQuery(text, fields.fields, fields.formerly);
    expect(query.problems).toEqual([]);
    return [a, b, c].filter((each) => matches(each, query, fields, known)).map((each) => each.id);
  };

  it("holds as a value of has: where what it reads is there and not empty, and free words search its text", () => {
    registerSessionFields([sessionFieldOf('acme/jotter', { ...JOT, kind: 'has', pill: null })]);
    expect(found('has:acme/jotter/jot')).toEqual(['a']);
    expect(found('-has:acme/jotter/jot')).toEqual(['b', 'c']);
    expect(found('design')).toEqual(['a']);
  });

  it('holds as a value of is: too, and free words leave a field alone that does not let them', () => {
    registerSessionFields([sessionFieldOf('acme/jotter', { ...JOT, id: 'noted', kind: 'is', search: false, pill: null })]);
    expect(found('is:acme/jotter/noted')).toEqual(['a']);
    expect(found('design')).toEqual([]);
  });

  it('a moment field is a field of its own by its full name, read as active: reads a moment', () => {
    const due = { a: { due: known.now + 86_400_000 }, b: { due: new Date(known.now - 86_400_000).toISOString() }, c: { due: 'soon' } };
    const momentKnown = facts({ sessionData: (plugin, s) => (plugin === 'acme/jotter' ? due[s.id as keyof typeof due] : undefined) });
    registerSessionFields([sessionFieldOf('acme/jotter', { ...JOT, id: 'due', kind: 'moment', from: '/due', search: false, pill: null })]);
    const fields = coreFields(ticketsNeedsYou());
    const query = (text: string): string[] => [a, b, c].filter((each) => matches(each, parseQuery(text, fields.fields, fields.formerly), fields, momentKnown)).map((each) => each.id);
    expect(query('acme/jotter/due:>today')).toEqual(['a']);
    expect(query('acme/jotter/due:<today')).toEqual(['b']);
  });

  it('a moment field takes no pill', () => {
    expect(check([{ ...JOT, kind: 'moment' }]).problems).toEqual([`${AT}sessionFields[0].pill is for an "is" or "has" field; a "moment" field has none.`]);
  });

  it("is read by a view's query, as main and the kit check one", () => {
    registerSessionFields([sessionFieldOf('acme/jotter', { ...JOT, pill: null })]);
    const read = viewsOf([{ name: 'acme/jotter', json: { id: 'jotted', name: 'Jotted', query: 'has:acme/jotter/jot', groupBy: 'none', sort: 'activity' } }], coreFields(ticketsNeedsYou()));
    expect(read.problems).toEqual([]);
  });
});
