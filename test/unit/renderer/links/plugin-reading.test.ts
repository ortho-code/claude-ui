import { describe, expect, it } from 'vitest';
import { indexPluginLinks, NO_PLUGIN_LINKS } from '../../../../src/renderer/links/plugin-index';
import { pluginReading } from '../../../../src/renderer/links/plugin-reading';
import type { ReadingView } from '../../../../src/renderer/links/reading';
import type { KindManifest } from '../../../../src/shared/plugins/contract';
import type { KnownOfKind } from '../../../../src/shared/plugins/known';
import type { PluginLinks, StoredLink } from '../../../../src/shared/plugins/stored-link';
import type { SessionSummary } from '../../../../src/shared/types';
import { kindManifest, pluginReport } from '../../../plugins';

const kind = (id: string, pill: KindManifest['pill'] = null): KindManifest => kindManifest(id, { pill });

const link = (kindId: string, key: string, more: Partial<StoredLink> = {}): StoredLink => ({ kind: kindId, key, label: key.toUpperCase(), details: [], muted: false, opens: { url: `https://x/${key}` }, role: null, settled: null, ...more });

const report = (plugin: string, kinds: KindManifest[], sessions: Record<string, StoredLink[]>, more: Partial<PluginLinks> = {}): PluginLinks => pluginReport(plugin, kinds, sessions, more);

describe('the plugins’ links as the window indexes them', () => {
  it('reads a link opening in the Editor as the artifact ref of its own session, and its settled state, null for none', () => {
    const published = link('page', 'a', { opens: { url: 'https://x/a', editor: { source: '/s/a.html', at: '2026-12-03T10:00:00Z', title: 'A', seq: 2 } }, settled: true });
    const index = indexPluginLinks([report('pages', [kind('page')], { s1: [published, link('page', 'b')] })]);
    expect(index.byKind.get('page')?.get('s1')).toEqual([
      { kind: 'page', key: 'a', label: 'A', details: [], muted: false, opens: { url: 'https://x/a', editor: { kind: 'artifact', session: 's1', url: 'https://x/a', title: 'A', seq: 2, source: '/s/a.html' } }, role: null, state: { settled: true } },
      { kind: 'page', key: 'b', label: 'B', details: [], muted: false, opens: { url: 'https://x/b' }, role: null, state: null },
    ]);
  });

  it('reads a link that opens a file as that file, at its line where it gives one', () => {
    const index = indexPluginLinks([report('todo', [kind('todo')], { s1: [link('todo', 'a', { opens: { file: '/t.md', line: 3 } }), link('todo', 'b', { opens: { file: '/t.md' } })] })]);
    expect(index.byKind.get('todo')?.get('s1')?.map((each) => each.opens)).toEqual([
      { file: '/t.md', line: 3 },
      { file: '/t.md', line: null },
    ]);
  });

  it('files a plugin’s links under each of its kinds', () => {
    const index = indexPluginLinks([report('two', [kind('story'), kind('epic')], { s1: [link('story', 'a'), link('epic', 'b'), link('story', 'c')] })]);
    expect(index.byKind.get('story')?.get('s1')?.map((each) => each.key)).toEqual(['a', 'c']);
    expect(index.byKind.get('epic')?.get('s1')?.map((each) => each.key)).toEqual(['b']);
  });

  it('gives a session a line that moves when a link of it changes in any plugin, and only then', () => {
    const lines = (second: StoredLink) => indexPluginLinks([report('one', [kind('page')], { s1: [link('page', 'a')], s2: [link('page', 'b')] }), report('two', [kind('todo')], { s1: [second] })]).lines;
    const before = lines(link('todo', 't'));
    const after = lines(link('todo', 't', { label: 'Renamed' }));
    expect(after.get('s1')).not.toBe(before.get('s1'));
    expect(after.get('s2')).toBe(before.get('s2'));
    expect(lines(link('todo', 't')).get('s1')).toBe(before.get('s1'));
    expect(before.has('s3')).toBe(false);
  });

  it('lays what the plugin knows of a link over what the session’s link says, for every session linking it', () => {
    const known = { 'T-1': { label: 'Fix login', details: ['blocked'], role: 'own', settled: true } };
    const index = indexPluginLinks([report('tickets', [kind('ticket')], { s1: [link('ticket', 'T-1')], s2: [link('ticket', 'T-1')] }, { known: { ticket: known } })]);
    for (const id of ['s1', 's2']) expect(index.byKind.get('ticket')?.get(id)?.[0]).toMatchObject({ label: 'Fix login', details: ['blocked'], role: 'own', state: { settled: true } });
  });

  it('keeps only the label the plugin last knew while it cannot tell, the rest as the session’s link says', () => {
    const known = { 'T-1': { label: 'Fix login', details: ['blocked'], role: 'own', settled: true } };
    const index = indexPluginLinks([report('tickets', [kind('ticket')], { s1: [link('ticket', 'T-1', { role: 'watching' })] }, { known: { ticket: known }, problem: 'offline' })]);
    expect(index.byKind.get('ticket')?.get('s1')?.[0]).toMatchObject({ label: 'Fix login', details: [], role: 'watching', state: null });
    expect(index.known.get('ticket')?.known('T-1')).toBeUndefined();
  });

  it('reads what a plugin requiring another tells of the links it adds to that one’s kind, the first plugin to tell of a key keeping it', () => {
    const index = indexPluginLinks([
      report('tickets', [kind('ticket')], {}),
      report('jira', [], { s1: [link('ticket', 'J-1')] }, { known: { ticket: { 'J-1': { label: 'From Jira', facts: { state: ['open'] } } } } }),
      report('late', [], { s2: [link('ticket', 'J-1')] }, { known: { ticket: { 'J-1': { label: 'Told twice' } } } }),
    ]);
    expect(index.byKind.get('ticket')?.get('s1')?.[0]?.label).toBe('From Jira');
    expect(index.byKind.get('ticket')?.get('s2')?.[0]?.label).toBe('From Jira');
    expect(index.known.get('ticket')?.known('J-1')).toEqual({ label: 'From Jira', facts: { state: ['open'] } });
  });

  it('moves a session’s line when what is known of its links changes, or whether it can be told, and not another session’s', () => {
    const lines = (more: Partial<PluginLinks>) => indexPluginLinks([report('tickets', [kind('ticket')], { s1: [link('ticket', 'T-1')], s2: [link('ticket', 'T-2')] }, more)]).lines;
    const before = lines({ known: { ticket: { 'T-1': { label: 'A' } } } });
    const relabelled = lines({ known: { ticket: { 'T-1': { label: 'B' } } } });
    expect(relabelled.get('s1')).not.toBe(before.get('s1'));
    expect(relabelled.get('s2')).toBe(before.get('s2'));
    expect(lines({ known: { ticket: { 'T-1': { label: 'A' } } }, problem: 'offline' }).get('s1')).not.toBe(before.get('s1'));
  });
});

describe('a plugin’s kind as the window reads and draws it', () => {
  const view = (index = NO_PLUGIN_LINKS) => ({ pluginLinks: index }) as ReadingView;
  const session = (id: string, goneFiles: string[] = []) => ({ id, goneFiles }) as unknown as SessionSummary;

  it('reads a link quieter where the file it opens, or shows its page from, was gone at the listing, and leaves the others as the plugin printed them', () => {
    const page = (key: string, more: Partial<StoredLink> = {}) => link('page', key, { opens: { url: `https://x/${key}`, editor: { source: `/s/${key}.html`, at: '', title: key, seq: null } }, ...more });
    const file = (key: string) => link('page', key, { opens: { file: `/s/${key}.md`, line: 1 } });
    const index = indexPluginLinks([report('pages', [kind('page')], { s1: [page('kept'), page('gone'), page('quiet', { muted: true }), link('page', 'plain'), file('here'), file('away')] })]);
    const read = pluginReading(kind('page')).read(session('s1', ['/s/gone.html', '/s/away.md']), view(index));
    expect(read.map(({ key, muted }) => [key, muted])).toEqual([
      ['kept', false],
      ['gone', true],
      ['quiet', true],
      ['plain', false],
      ['here', false],
      ['away', true],
    ]);
  });

  it('reads a session’s links of its own kind alone', () => {
    const index = indexPluginLinks([report('two', [kind('story'), kind('epic')], { s1: [link('story', 'a'), link('epic', 'b')] })]);
    expect(pluginReading(kind('story')).read(session('s1'), view(index)).map((each) => each.key)).toEqual(['a']);
    expect(pluginReading(kind('story')).read(session('s2'), view(index))).toEqual([]);
  });

  it('draws its mark by its id and its words, with a pill only where its manifest gives one', () => {
    const withPill = pluginReading(kind('todo', { words: 'Todo', tooltip: 'Show only sessions with a todo item' })).drawing;
    expect(withPill).toMatchObject({ className: 'todo-badge', one: 'todo', many: 'todos', how: 'here', menu: 'todos', pill: { words: 'Todo', tooltip: 'Show only sessions with a todo item' }, inTooltip: false });
    expect(withPill.icon).toContain('<svg');
    expect(pluginReading(kind('todo')).drawing).not.toHaveProperty('pill');
  });

  it('gives its fields what its plugin knows, and nothing known for a kind no plugin told of', () => {
    const index = indexPluginLinks([report('tickets', [kind('ticket')], { s1: [link('ticket', 'T-1')] }, { known: { ticket: { 'T-1': { label: 'A' } } } })]);
    expect((pluginReading(kind('ticket')).facts?.(view(index)) as KnownOfKind).known('T-1')).toEqual({ label: 'A' });
    expect((pluginReading(kind('other')).facts?.(view(index)) as KnownOfKind).known('T-1')).toBeUndefined();
  });
});

describe('a plugin’s kind with a standing as the window draws it', () => {
  /** A ticket kind coloured danger while blocked, by a type the registry does not have and so fires for every role; open, by a type for a role no link has, so normal and waiting on the team; muted once done. */
  const ticket = kindManifest('ticket', {
    roles: [{ value: 'own', words: 'yours' }],
    fields: [{ name: 'state', words: 'its state', values: ['open', 'blocked', 'done'].map((value) => ({ value, words: value, tokens: false })) }],
    standing: [
      { when: 'ticket.state:done', words: 'done', counted: 'done', tone: 'muted', type: null },
      { when: 'ticket.state:blocked', words: 'blocked', counted: 'blocked', tone: 'danger', type: 'ticket.blocked' },
      { when: 'ticket.state:open', words: 'open', counted: 'open', tone: 'normal', type: 'ticket.open' },
    ],
    waitsOn: { own: 'the team' },
  });
  const reading = pluginReading(ticket);
  const registry = { categories: [], types: [{ id: 'ticket.open', roles: ['someone-else'] }] } as unknown as ReadingView['needsYouTypes'];
  const view = (index: ReturnType<typeof indexPluginLinks>) => ({ pluginLinks: index, needsYouTypes: registry }) as ReadingView;
  const session = (id: string) => ({ id, goneFiles: [] }) as unknown as SessionSummary;
  const ticketLink = (key: string) => ({ kind: 'ticket', key, label: key, details: [], muted: false, opens: { url: `https://t/${key}` }, role: null, settled: null }) as StoredLink;
  const indexOf = (states: Record<string, string>, problem: string | null = null) =>
    indexPluginLinks([report('tickets', [ticket], { s1: Object.keys(states).map(ticketLink) }, { problem, known: { ticket: Object.fromEntries(Object.entries(states).map(([key, state]) => [key, { role: 'own', facts: { state: [state] }, details: ['team', { standing: true }] }])) } })]);

  it('inks its mark with the strongest of its links, counting those that set it, and each link’s dot in its own', () => {
    const index = indexOf({ 'T-1': 'blocked', 'T-2': 'blocked', 'T-3': 'done' });
    expect(reading.drawing.className).toBe('ticket-badge link-ink');
    expect(reading.drawing.rollUp?.(session('s1'), view(index))).toEqual({ classes: ['tone-danger'], says: '2 blocked' });
    const [blocked, , done] = reading.read(session('s1'), view(index));
    expect(reading.drawing.dot?.(blocked, view(index), session('s1'))).toBe('nudge link-dot link-ink tone-danger');
    expect(reading.drawing.dot?.(done, view(index), session('s1'))).toBe('nudge link-dot link-ink tone-muted');
  });

  it('writes the standing’s words and who a link waits on in its place under the link, where it is drawn', () => {
    const index = indexOf({ 'T-1': 'open' });
    expect(reading.read(session('s1'), view(index), true)[0]?.details).toEqual(['team', 'open', 'waiting on the team']);
    expect(reading.read(session('s1'), view(index))[0]?.details).toEqual(['team']);
  });

  it('says why it cannot tell, on its mark and on a section reading it, and gives its links the hollow dot of nothing known', () => {
    const index = indexOf({ 'T-1': 'blocked' }, 'the tracker did not answer');
    expect(reading.drawing.rollUp?.(session('s1'), view(index))).toEqual({ classes: ['tone-normal'], says: 'no status: the tracker did not answer' });
    expect(reading.cannotAnswer?.([session('s1')], view(index))).toBe('the tracker did not answer');
    expect(reading.cannotAnswer?.([session('s2')], view(index))).toBeNull();
    expect(reading.drawing.dot?.(reading.read(session('s1'), view(index))[0], view(index), session('s1'))).toBe('nudge single');
  });

  it('leaves a kind without a standing its plain mark', () => {
    const plain = pluginReading(kindManifest('note'));
    expect(plain.drawing.className).toBe('note-badge');
    expect(plain.drawing).not.toHaveProperty('rollUp');
    expect(plain).not.toHaveProperty('cannotAnswer');
  });
});
