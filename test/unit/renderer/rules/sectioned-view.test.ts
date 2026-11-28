import { describe, expect, it } from 'vitest';
import { coreFields } from '../../../../src/shared/query/fields';
import type { SessionSummary } from '../../../../src/shared/types';
import { offeredBy, prStatusNote, sectionsOf, type PrStatusFacts, type SectionedView } from '../../../../src/renderer/rules/sectioned-view';
import { bundledNeedsYou } from '../../../renderer/support/needs-you';
import { ago, facts, only } from '../../shared/query/facts';
import { session as fixture } from '../fixtures';

const fields = coreFields(bundledNeedsYou());

const session = (id: string, days: number): SessionSummary => fixture({ id, title: id, lastActivity: ago(days) });

/** Pinned sessions first, newest first, then noted ones, oldest first, among those not set aside. */
const VIEW: SectionedView = {
  id: 'test',
  name: 'Test',
  query: '-is:set-aside',
  order: 1,
  enabled: true,
  sections: [
    { id: 'pinned', name: 'Pinned', query: 'is:pinned', sort: 'activity', lines: 'time' },
    { id: 'noted', name: 'Noted', query: 'has:note', sort: 'activity-oldest', lines: 'state' },
  ],
};

const given = facts({ pinned: only('pin-old', 'pin-new', 'both'), note: (s) => (['note-old', 'note-new', 'both', 'aside'].includes(s.id) ? 'a note' : undefined), setAside: (s) => (s.id === 'aside' ? { at: 0, due: null } : undefined) });
const sessions = [session('note-new', 1), session('pin-old', 9), session('both', 5), session('note-old', 8), session('aside', 3), session('pin-new', 2), session('neither', 4)];

describe('sectionsOf', () => {
  it('puts a session in the first section whose query holds, each section in its own order', () => {
    const shown = sectionsOf(VIEW, sessions, fields, given);
    expect(shown.map((section) => [section.id, section.rows.map((row) => row.id)])).toEqual([
      ['pinned', ['pin-new', 'both', 'pin-old']],
      ['noted', ['note-old', 'note-new']],
    ]);
  });

  it('keeps a section with no rows, so it can say why it is empty', () => {
    const shown = sectionsOf(VIEW, [session('neither', 1)], fields, given);
    expect(shown.map((section) => [section.id, section.rows.length])).toEqual([
      ['pinned', 0],
      ['noted', 0],
    ]);
  });

  it('throws on a query of its own that does not read, naming the view', () => {
    expect(() => sectionsOf({ ...VIEW, query: 'nosuchfield:x' }, sessions, fields, given)).toThrow(/Test view's query "nosuchfield:x"/);
  });
});

describe("a section's note on what GitHub says", () => {
  const linked = fixture({ id: 'linked', title: 'linked', lastActivity: ago(2), prs: [{ repository: 'acme/app', number: 1, url: 'https://github.com/acme/app/pull/1' }] });
  const off: PrStatusFacts = { prStatusOn: false, prStatus: { statuses: {}, problem: null } };
  const view = (query: string): SectionedView => ({ ...VIEW, query: '', sections: [{ id: 'one', name: 'One', query, sort: 'activity', lines: 'time' }] });
  const note = (query: string, sessions: SessionSummary[] = [linked], pr: PrStatusFacts | null = off): string | null => sectionsOf(view(query), sessions, fields, given, pr)[0].note;

  it('says why it cannot answer on a section whose query reads what GitHub says of a PR, and nothing on one that does not', () => {
    const reading = ['pr.state:merged', 'is:ready-to-finish', 'pr:own', '-pr.state:open is:pinned'];
    expect(reading.map((query) => note(query))).toEqual(reading.map(() => "PR status is off in Settings, so what GitHub says of these sessions' PRs is not known."));
    expect(['is:pinned', 'pr:1', 'pr:acme/app#1', 'has:pr'].map((query) => note(query))).toEqual([null, null, null, null]);
  });

  it('says nothing while no session the view looks at links a PR, while GitHub has answered, or where the caller asks for no note', () => {
    expect(note('pr.state:merged', [session('plain', 1)])).toBeNull();
    expect(note('pr.state:merged', [linked], { prStatusOn: true, prStatus: { statuses: { 'acme/app#1': { state: 'merged', role: 'own' } }, problem: null } })).toBeNull();
    expect(note('pr.state:merged', [linked], null)).toBeNull();
  });
});

describe('prStatusNote', () => {
  const offered = [fixture({ id: 'a', title: 'a', lastActivity: ago(40), prs: [{ repository: 'acme/app', number: 1, url: 'https://github.com/acme/app/pull/1' }] })];
  it('says why it cannot answer: PR status off, a failed ask, or no answer yet; and nothing while it can, or while nothing links a PR', () => {
    expect(prStatusNote(offered, { prStatusOn: false, prStatus: { statuses: {}, problem: null } })).toBe("PR status is off in Settings, so what GitHub says of these sessions' PRs is not known.");
    expect(prStatusNote(offered, { prStatusOn: true, prStatus: { statuses: {}, problem: 'gh is missing' } })).toBe('GitHub could not be asked: gh is missing');
    expect(prStatusNote(offered, { prStatusOn: true, prStatus: { statuses: {}, problem: null } })).toBe('Asking GitHub…');
    expect(prStatusNote(offered, { prStatusOn: true, prStatus: { statuses: { 'acme/app#1': { state: 'merged', role: 'own' } }, problem: null } })).toBeNull();
    expect(prStatusNote([session('b', 40)], { prStatusOn: false, prStatus: { statuses: {}, problem: null } })).toBeNull();
  });
});

describe('offeredBy', () => {
  it('holds every session that meets the shared query, those no section takes included', () => {
    expect(offeredBy(VIEW, sessions, fields, given).map((s) => s.id)).toEqual(['note-new', 'pin-old', 'both', 'note-old', 'pin-new', 'neither']);
  });
});
