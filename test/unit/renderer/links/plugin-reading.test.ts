import { describe, expect, it } from 'vitest';
import { indexPluginLinks, NO_PLUGIN_LINKS, pluginReading } from '../../../../src/renderer/links/plugin-reading';
import type { ReadingView } from '../../../../src/renderer/links/reading';
import type { KindManifest } from '../../../../src/shared/plugins/contract';
import type { PluginLinks, StoredLink } from '../../../../src/shared/plugins/stored-link';
import type { SessionSummary } from '../../../../src/shared/types';

const kind = (id: string, pill: KindManifest['pill'] = null): KindManifest => ({ id, icon: 'check', one: id, many: `${id}s`, how: 'here', menu: `${id}s`, has: null, pill, inTooltip: false, settles: null });

const link = (kindId: string, key: string, more: Partial<StoredLink> = {}): StoredLink => ({ kind: kindId, key, label: key.toUpperCase(), details: [], muted: false, opens: { url: `https://x/${key}` }, role: null, settled: null, ...more });

const report = (plugin: string, kinds: KindManifest[], sessions: Record<string, StoredLink[]>): PluginLinks => ({ plugin, kinds, sessions });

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
});
