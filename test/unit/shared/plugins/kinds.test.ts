import { describe, expect, it } from 'vitest';
import { pluginKind } from '../../../../src/shared/plugins/kinds';
import type { KindManifest, KnownLink } from '../../../../src/shared/plugins/contract';
import type { Field } from '../../../../src/shared/query/field';
import type { StoredLink } from '../../../../src/shared/plugins/stored-link';
import { session } from '../../renderer/fixtures';
import { kindManifest, pluginReport } from '../../../plugins';
import { facts } from '../query/facts';

const manifest = (more: Partial<KindManifest>): KindManifest => kindManifest('todo', { one: 'item', many: 'items', menu: 'Items', ...more });

describe('a plugin’s kind of link as every process knows it', () => {
  it('gives `has:` its words and Ready to finish its settling where the manifest names them', () => {
    expect(pluginKind(manifest({ has: 'has a todo item', settles: 'every todo item it names is done' }))).toEqual({ id: 'todo', has: { words: 'has a todo item' }, settles: 'every todo item it names is done', fields: [] });
  });

  it('leaves `has:` without it, and its links out of Ready to finish, where the manifest says null', () => {
    const kind = pluginKind(manifest({}));
    expect(kind.has).toBeNull();
    expect(kind).not.toHaveProperty('settles');
  });
});

describe('the fields a plugin’s kind declares', () => {
  const ticket = kindManifest('ticket', {
    one: 'ticket',
    words: true,
    roles: [
      { value: 'own', words: 'yours' },
      { value: 'watching', words: 'one you watch' },
    ],
    fields: [{ name: 'state', words: 'is in that state', values: [{ value: 'open', words: 'open', tokens: false }, { value: 'blocked', words: 'blocked', tokens: true }, { value: 'done', words: 'done', tokens: false }] }],
  });
  const kind = pluginKind(ticket);
  const field = (name: string): Field => kind.fields.find((each) => each.name === name)!;
  const link = (key: string, more: Partial<StoredLink> = {}): StoredLink => ({ kind: 'ticket', key, label: key, details: [], muted: false, opens: { url: `https://t/${key}` }, role: null, settled: null, ...more });

  const a = session({ id: 'a', title: 'a' });
  const b = session({ id: 'b', title: 'b' });
  /** Session a links T-1, b links T-2, and the plugin says `known` of them, or that it cannot tell. */
  const said = (known: Record<string, KnownLink>, problem: string | null = null) => facts({ plugins: [pluginReport('tickets', [ticket], { a: [link('T-1')], b: [link('T-2')] }, { known: { ticket: known }, problem })] });
  const holding = (name: string, value: string, of: ReturnType<typeof said>): string[] => [a, b].filter((each) => field(name).holds(each, value, ':', of)).map((each) => each.id);

  it('gives the kind a field of its id only where it declares roles, and one per declared field', () => {
    expect(kind.fields.map((each) => each.name)).toEqual(['ticket', 'ticket.state']);
    expect(pluginKind(kindManifest('note', { fields: ticket.fields })).fields.map((each) => each.name)).toEqual(['note.state']);
  });

  it('holds `<kind>.<field>:` for a session linking a link known to hold that value, and for none while the plugin cannot tell', () => {
    const known = { 'T-1': { facts: { state: ['open'] } }, 'T-2': { facts: { state: ['done'] } } };
    expect(holding('ticket.state', 'open', said(known))).toEqual(['a']);
    expect(holding('ticket.state', 'open', said(known, 'the tracker did not answer'))).toEqual([]);
  });

  it('says a value cannot be told where the plugin printed it untold for one of the session’s links', () => {
    const of = said({ 'T-1': { untold: { state: ['blocked'] } }, 'T-2': { facts: { state: ['blocked'] } } });
    expect(field('ticket.state').knowsOf?.(a, 'blocked', of)).toBe(false);
    expect(field('ticket.state').knowsOf?.(b, 'blocked', of)).toBe(true);
  });

  it('gives a value that takes tokens the tokens of the links holding it, and null where one could not say them', () => {
    expect(field('ticket.state').tokensOf?.(a, 'blocked', said({ 'T-1': { facts: { state: [{ value: 'blocked', tokens: ['x', 'y'] }] } } }))).toEqual(['x', 'y']);
    expect(field('ticket.state').tokensOf?.(a, 'blocked', said({ 'T-1': { facts: { state: [{ value: 'blocked', tokens: null }] } } }))).toBeNull();
    expect(field('ticket.state').tokensOf?.(a, 'open', said({ 'T-1': { facts: { state: ['open'] } } }))).toEqual([]);
  });

  it('holds `<kind>:` by the role the plugin knows, by the key or by a name, without regard to capitals', () => {
    const of = said({ 'T-1': { role: 'own', names: ['Login bug'] }, 'T-2': { role: 'watching' } });
    expect(holding('ticket', 'own', of)).toEqual(['a']);
    expect(holding('ticket', 't-2', of)).toEqual(['b']);
    expect(holding('ticket', 'login BUG', of)).toEqual(['a']);
  });

  it('reads the kind’s state for a role and a declared field, and not for a key or a name, which are the link’s own', () => {
    expect(field('ticket').readsStateOf?.('own')).toEqual(['ticket']);
    expect(field('ticket').readsStateOf?.('T-1')).toEqual([]);
    expect(field('ticket.state').readsStateOf?.('open')).toEqual(['ticket']);
  });

  it('gives free words a link’s label and names where the kind asks for words, and none where it does not', () => {
    const of = said({ 'T-1': { label: 'Fix the login', names: ['LOGIN-1'] } });
    expect(kind.words?.(a, of)).toEqual(['Fix the login', 'LOGIN-1']);
    expect(pluginKind(kindManifest('ticket'))).not.toHaveProperty('words');
  });
});
