import { describe, expect, it } from 'vitest';
import { coreFields } from '../../../../src/shared/query/fields';
import type { SessionSummary } from '../../../../src/shared/types';
import { offeredBy, sectionsOf, type SectionedView, type StateNote } from '../../../../src/renderer/rules/sectioned-view';
import { CANNOT_TELL, notesOf } from './notes';
import { TICKET, ticketsNeedsYou, ticketsReport } from '../../../tickets';
import { ago, facts, only } from '../../shared/query/facts';
import { session as fixture } from '../fixtures';

const fields = coreFields(ticketsNeedsYou());

const session = (id: string, days: number): SessionSummary => fixture({ id, title: id, lastActivity: ago(days) });

/** Running sessions first, newest first, then those with a tab, oldest first, among those not set aside. */
const VIEW: SectionedView = {
  id: 'test',
  name: 'Test',
  query: '-is:set-aside',
  sections: [
    { id: 'running', name: 'Running', query: 'is:running', sort: 'activity', lines: 'time' },
    { id: 'tabbed', name: 'Tabbed', query: 'is:working', sort: 'activity-oldest', lines: 'state' },
  ],
};

const given = facts({ running: only('run-old', 'run-new', 'both'), tabbed: only('tab-old', 'tab-new', 'both', 'aside'), setAside: (s) => (s.id === 'aside' ? { at: 0, due: null } : undefined) });
const sessions = [session('tab-new', 1), session('run-old', 9), session('both', 5), session('tab-old', 8), session('aside', 3), session('run-new', 2), session('neither', 4)];

describe('sectionsOf', () => {
  it('puts a session in the first section whose query holds, each section in its own order', () => {
    const shown = sectionsOf(VIEW, sessions, fields, given);
    expect(shown.map((section) => [section.id, section.rows.map((row) => row.id)])).toEqual([
      ['running', ['run-new', 'both', 'run-old']],
      ['tabbed', ['tab-old', 'tab-new']],
    ]);
  });

  it('keeps a section with no rows, so it can say why it is empty', () => {
    const shown = sectionsOf(VIEW, [session('neither', 1)], fields, given);
    expect(shown.map((section) => [section.id, section.rows.length])).toEqual([
      ['running', 0],
      ['tabbed', 0],
    ]);
  });

  it('throws on a query of its own that does not read, naming the view', () => {
    expect(() => sectionsOf({ ...VIEW, query: 'nosuchfield:x' }, sessions, fields, given)).toThrow(/Test view's query "nosuchfield:x"/);
  });
});

describe("a section's note on what a plugin cannot tell", () => {
  const linked = fixture({ id: 'linked', title: 'linked', lastActivity: ago(2) });
  const off = notesOf([ticketsReport({ linked: [{ n: 1 }] }, CANNOT_TELL)]);
  const view = (query: string): SectionedView => ({ ...VIEW, query: '', sections: [{ id: 'one', name: 'One', query, sort: 'activity', lines: 'time' }] });
  const note = (query: string, sessions: SessionSummary[] = [linked], notes: StateNote | null = off): string | null => sectionsOf(view(query), sessions, fields, given, notes)[0].note;

  it('says why it cannot answer on a section whose query reads what the plugin tells of a link, and nothing on one that does not', () => {
    const reading = [`${TICKET}.state:done`, 'is:ready-to-finish', `${TICKET}:owner`, `-${TICKET}.state:open is:running`];
    expect(reading.map((query) => note(query))).toEqual(reading.map(() => CANNOT_TELL));
    expect(['is:running', `${TICKET}:1`, `${TICKET}:t-1`, `has:${TICKET}`].map((query) => note(query))).toEqual([null, null, null, null]);
  });

  it('says nothing while no session the view looks at links one, while the plugin can tell, or where the caller asks for no note', () => {
    expect(note(`${TICKET}.state:done`, [session('plain', 1)])).toBeNull();
    expect(note(`${TICKET}.state:done`, [linked], notesOf([ticketsReport({ linked: [{ n: 1, state: ['done'], settled: true }] })]))).toBeNull();
    expect(note(`${TICKET}.state:done`, [linked], null)).toBeNull();
  });
});

describe('offeredBy', () => {
  it('holds every session that meets the shared query, those no section takes included', () => {
    expect(offeredBy(VIEW, sessions, fields, given).map((s) => s.id)).toEqual(['tab-new', 'run-old', 'both', 'tab-old', 'run-new', 'neither']);
  });
});
