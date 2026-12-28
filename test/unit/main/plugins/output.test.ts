import { describe, it, expect } from 'vitest';
import { checkLinksOutput } from '../../../../src/main/plugins/output';
import { kindManifest } from '../../../plugins';

const kinds = (...ids: string[]) => ids.map((id) => kindManifest(id));

const LINK = { key: 'https://x/a', label: 'A page', opens: { url: 'https://x/a' } };
const out = (sessions: unknown, format: unknown = 1): string => JSON.stringify({ format, sessions });
const problem = (text: string, adds = kinds('page')): string | null => {
  const checked = checkLinksOutput(text, adds);
  return 'refused' in checked ? checked.refused : null;
};

describe('checkLinksOutput', () => {
  it('keeps each session’s links, the plugin’s one kind named and each left-out field at its default', () => {
    expect(checkLinksOutput(out({ s1: [LINK], s2: [] }), kinds('page'))).toEqual({
      sessions: {
        s1: [{ kind: 'page', key: 'https://x/a', label: 'A page', details: [], muted: false, opens: { url: 'https://x/a' }, role: null, settled: null }],
        s2: [],
      },
      known: {},
      problem: null,
    });
  });

  it('keeps every field a link may give', () => {
    const link = { kind: 'page', key: 'k', label: 'L', details: ['one', 'two'], muted: true, opens: { url: 'https://x', page: { source: '/tmp/a.html', at: '2026-12-03T10:00:00Z', title: 'A', seq: 2 } }, role: 'own', settled: true };
    expect(checkLinksOutput(out({ s1: [link] }), kinds('page'))).toEqual({ sessions: { s1: [link] }, known: {}, problem: null });
  });

  it('keeps a link that opens a file, at a line', () => {
    expect(checkLinksOutput(out({ s1: [{ ...LINK, opens: { file: '/home/me/TODO.md', line: 12 } }] }), kinds('page'))).toMatchObject({ sessions: { s1: [{ opens: { file: '/home/me/TODO.md', line: 12 } }] } });
  });

  it('refuses what does not parse, saying why', () => {
    expect(problem('not json')).toMatch(/^what it printed does not parse: /);
  });

  it('refuses a format missing or one it does not read, a number given as version, and sessions that are not an object', () => {
    expect(problem(out({}, 2))).toBe('format 2 is not one this build reads (it reads 1).');
    expect(problem('{ "sessions": {} }')).toBe('format is missing (this build reads 1).');
    expect(problem('{ "version": 1, "sessions": {} }')).toBe('version is format now: print "format": 1 in its place.');
    expect(problem(out([]))).toBe('sessions is not an object.');
  });

  it('asks a plugin of several kinds to name each link’s, and refuses a kind it does not add', () => {
    expect(problem(out({ s1: [LINK] }), kinds('page', 'draft'))).toBe('sessions.s1[0].kind is missing: this plugin adds page, draft.');
    expect(problem(out({ s1: [{ ...LINK, kind: 'story' }] }))).toBe('sessions.s1[0].kind "story" is not a kind this plugin adds (it adds: page).');
  });

  it("refuses a kind printed by the bare name it had before names were full, naming the full one it adds", () => {
    expect(problem(out({ s1: [{ ...LINK, kind: 'page' }] }), kinds('acme/pages/page', 'acme/pages/draft'))).toBe('sessions.s1[0].kind "page" is not a kind this plugin adds (it adds: acme/pages/page, acme/pages/draft).');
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
    expect(problem(out({ s1: [{ ...LINK, opens: { url: 'https://x', page: { source: '/a', at: '', title: 'A', seq: 'one' } } }] }))).toBe('sessions.s1[0].opens.page.seq is not a number or null.');
  });

  it('refuses two links of a kind with one key in a session, and keeps one key in two sessions', () => {
    expect(problem(out({ s1: [LINK, LINK] }))).toBe('sessions.s1 has two page links keyed https://x/a.');
    expect(problem(out({ s1: [LINK], s2: [LINK] }))).toBeNull();
  });

  describe('what is known of the links', () => {
    const ticket = kindManifest('ticket', {
      roles: [{ value: 'own', words: 'yours' }],
      fields: [{ name: 'state', words: 'its state', values: [{ value: 'open', words: 'open', tokens: false }, { value: 'asked', words: 'asked', tokens: true }] }],
    });
    const knownOut = (known: unknown, problem?: unknown): string => JSON.stringify({ format: 1, sessions: {}, known, ...(problem === undefined ? {} : { problem }) });
    const refused = (known: unknown): string | null => problem(knownOut(known), [ticket]);

    it('keeps what is known per kind and key, each field it gives, a key given null as one to forget, and the plugin’s problem', () => {
      const known = { label: '#7', details: ['open'], role: 'own', settled: false, names: ['7'], facts: { state: ['open', { value: 'asked', tokens: ['r1'] }] }, untold: { state: ['asked'] } };
      expect(checkLinksOutput(knownOut({ ticket: { 'a#7': known, 'a#8': null } }, 'gh is not logged in'), [ticket])).toEqual({ sessions: {}, known: { ticket: { 'a#7': known, 'a#8': null } }, problem: 'gh is not logged in' });
    });

    it('keeps tokens null where the plugin cannot say them, and reads a blank problem as none', () => {
      expect(checkLinksOutput(knownOut({ ticket: { k: { facts: { state: [{ value: 'asked', tokens: null }] } } } }, ' '), [ticket])).toMatchObject({ known: { ticket: { k: { facts: { state: [{ value: 'asked', tokens: null }] } } } }, problem: null });
    });

    it('refuses a kind the plugin does not add, a field or value its kind does not declare, and a role it does not', () => {
      expect(refused({ page: {} })).toBe('known.page is not a kind this plugin adds (it adds: ticket).');
      expect(refused({ ticket: { k: { facts: { colour: [] } } } })).toBe('known.ticket.k.facts.colour is not a field of ticket (it has: state).');
      expect(refused({ ticket: { k: { facts: { state: ['merged'] } } } })).toBe('known.ticket.k.facts.state[0] "merged" is not a value of state (it takes: open, asked).');
      expect(refused({ ticket: { k: { untold: { state: ['merged'] } } } })).toBe('known.ticket.k.untold.state[0] "merged" is not a value of state (it takes: open, asked).');
      expect(refused({ ticket: { k: { role: 'reviewing' } } })).toBe('known.ticket.k.role reviewing is not a role of ticket (it has: own).');
    });

    it('keeps lines under a link as texts, texts with a moment, and the standing’s place with a moment where given', () => {
      const details = ['acme/app', { text: 'open since', at: '2026-11-10T08:30:00Z' }, { standing: true }, { standing: true, at: '2026-11-11T09:00:00Z' }];
      expect(checkLinksOutput(knownOut({ ticket: { k: { details } } }), [ticket])).toMatchObject({ known: { ticket: { k: { details } } } });
    });

    it('refuses a line with a moment that is no time, and a standing’s place with a text of its own', () => {
      expect(refused({ ticket: { k: { details: [{ text: 'open since', at: 'soon' }] } } })).toBe('known.ticket.k.details[0].at is not a time.');
      expect(refused({ ticket: { k: { details: [{ standing: true, text: 'x' }] } } })).toBe("known.ticket.k.details[0] gives the standing's place as standing: true, without text.");
    });

    it('refuses tokens on a value that takes none, and tokens that are not texts', () => {
      expect(refused({ ticket: { k: { facts: { state: [{ value: 'open', tokens: [] }] } } } })).toBe('known.ticket.k.facts.state[0]: open takes no tokens.');
      expect(refused({ ticket: { k: { facts: { state: [{ value: 'asked', tokens: [1] }] } } } })).toBe('known.ticket.k.facts.state[0].tokens is not a list of texts or null.');
    });
  });

  it('refuses the whole output for one bad link, so the plugin keeps its last links', () => {
    expect(checkLinksOutput(out({ s1: [LINK], s2: [{ label: 'no key' }] }), kinds('page'))).toEqual({ refused: 'sessions.s2[0].key is not a text.' });
  });
});
