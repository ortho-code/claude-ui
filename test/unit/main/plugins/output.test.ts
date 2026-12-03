import { describe, it, expect } from 'vitest';
import { checkLinksOutput } from '../../../../src/main/plugins/output';

const LINK = { key: 'https://x/a', label: 'A page', opens: { url: 'https://x/a' } };
const out = (sessions: unknown, version: unknown = 1): string => JSON.stringify({ version, sessions });
const problem = (text: string, kinds = ['page']): string | null => {
  const checked = checkLinksOutput(text, kinds);
  return 'problem' in checked ? checked.problem : null;
};

describe('checkLinksOutput', () => {
  it('keeps each session’s links, the plugin’s one kind named and each left-out field at its default', () => {
    expect(checkLinksOutput(out({ s1: [LINK], s2: [] }), ['page'])).toEqual({
      sessions: {
        s1: [{ kind: 'page', key: 'https://x/a', label: 'A page', details: [], muted: false, opens: { url: 'https://x/a' }, role: null, settled: null }],
        s2: [],
      },
    });
  });

  it('keeps every field a link may give', () => {
    const link = { kind: 'page', key: 'k', label: 'L', details: ['one', 'two'], muted: true, opens: { url: 'https://x', editor: { source: '/tmp/a.html', at: '2026-12-03T10:00:00Z', title: 'A', seq: 2 } }, role: 'own', settled: true };
    expect(checkLinksOutput(out({ s1: [link] }), ['page'])).toEqual({ sessions: { s1: [link] } });
  });

  it('keeps a link that opens a file, at a line', () => {
    expect(checkLinksOutput(out({ s1: [{ ...LINK, opens: { file: '/home/me/TODO.md', line: 12 } }] }), ['page'])).toMatchObject({ sessions: { s1: [{ opens: { file: '/home/me/TODO.md', line: 12 } }] } });
  });

  it('refuses what does not parse, saying why', () => {
    expect(problem('not json')).toMatch(/^what it printed does not parse: /);
  });

  it('refuses a version it does not read, and sessions that are not an object', () => {
    expect(problem(out({}, 2))).toBe('version 2 is not one this build reads (it reads 1).');
    expect(problem(out([]))).toBe('sessions is not an object.');
  });

  it('asks a plugin of several kinds to name each link’s, and refuses a kind it does not add', () => {
    expect(problem(out({ s1: [LINK] }), ['page', 'draft'])).toBe('sessions.s1[0].kind is missing: this plugin adds page, draft.');
    expect(problem(out({ s1: [{ ...LINK, kind: 'pr' }] }))).toBe('sessions.s1[0].kind "pr" is not a kind this plugin adds (it adds: page).');
  });

  it('refuses a link without a key, a label or somewhere to go', () => {
    expect(problem(out({ s1: [{ ...LINK, key: '' }] }))).toBe('sessions.s1[0].key is not a text.');
    expect(problem(out({ s1: [{ ...LINK, label: 3 }] }))).toBe('sessions.s1[0].label is not a text.');
    expect(problem(out({ s1: [{ ...LINK, opens: {} }] }))).toBe('sessions.s1[0].opens names neither or both of url and file; give one.');
  });

  it('refuses a field of the wrong type', () => {
    expect(problem(out({ s1: [{ ...LINK, details: 'x' }] }))).toBe('sessions.s1[0].details is not a list of texts.');
    expect(problem(out({ s1: [{ ...LINK, settled: 'yes' }] }))).toBe('sessions.s1[0].settled is not true, false or null.');
    expect(problem(out({ s1: [{ ...LINK, opens: { file: '/a', line: 0 } }] }))).toBe('sessions.s1[0].opens.line is not a line number.');
    expect(problem(out({ s1: [{ ...LINK, opens: { url: 'https://x', editor: { source: '/a', at: '', title: 'A', seq: 'one' } } }] }))).toBe('sessions.s1[0].opens.editor.seq is not a number or null.');
  });

  it('refuses two links of a kind with one key in a session, and keeps one key in two sessions', () => {
    expect(problem(out({ s1: [LINK, LINK] }))).toBe('sessions.s1 has two page links keyed https://x/a.');
    expect(problem(out({ s1: [LINK], s2: [LINK] }))).toBeNull();
  });

  it('refuses the whole output for one bad link, so the plugin keeps its last links', () => {
    expect(checkLinksOutput(out({ s1: [LINK], s2: [{ label: 'no key' }] }), ['page'])).toEqual({ problem: 'sessions.s2[0].key is not a text.' });
  });
});
