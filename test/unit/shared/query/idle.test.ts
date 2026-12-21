import { afterEach, describe, expect, it } from 'vitest';
import { registerSessionFields, sessionFieldOf } from '../../../../src/shared/plugins/session-fields';
import { matches } from '../../../../src/shared/query/evaluate';
import { coreFields } from '../../../../src/shared/query/fields';
import { parseQuery } from '../../../../src/shared/query/parse';
import { viewsOf } from '../../../../src/shared/views/view';
import { TICKET, ticketsNeedsYou, ticketsReport } from '../../../tickets';
import { session } from '../../renderer/fixtures';
import { facts } from './facts';

// A name of a plugin not in force reads, and holds of no session, with a line saying why (decision 0379).

const OFF = { name: 'acme/notes', why: 'it is switched off in the settings' };
const a = session({ id: 'a', title: 'a' });
const b = session({ id: 'b', title: 'b' });

afterEach(() => registerSessionFields([]));

/** The query `text` read with `acme/notes` not in force, and the ids of the sessions it holds of; `acme/tickets` in force, `a` linking a ticket. */
function read(text: string): { ids: string[]; problems: string[]; idle: string[] } {
  const fields = coreFields(ticketsNeedsYou(), [OFF]);
  const query = parseQuery(text, fields.fields, fields.formerly, fields.out);
  const known = facts({ plugins: [ticketsReport({ a: [{ n: 1 }] })] });
  return { ids: [a, b].filter((each) => matches(each, query, fields, known)).map((each) => each.id), problems: query.problems.map((problem) => problem.message), idle: query.idle.map((idle) => idle.message) };
}

describe('a name of a plugin not in force', () => {
  it('as a value of has: holds of no session, and its negation of every one, with why', () => {
    expect(read('has:acme/notes/note')).toEqual({ ids: [], problems: [], idle: ['has:acme/notes/note holds of no session: it belongs to acme/notes, which is not in force: it is switched off in the settings.'] });
    expect(read('-has:acme/notes/note').ids).toEqual(['a', 'b']);
  });

  it('as a field of its own holds of no session, whatever value it is given', () => {
    expect(read('acme/notes/note.state:anything')).toEqual({ ids: [], problems: [], idle: ['acme/notes/note.state: holds of no session: it belongs to acme/notes, which is not in force: it is switched off in the settings.'] });
  });

  it('among other values of a field is left out, the others holding as before', () => {
    expect(read(`has:acme/notes/note,${TICKET}`)).toMatchObject({ ids: ['a'], problems: [] });
    expect(read(`has:acme/notes/note,${TICKET}`).idle).toHaveLength(1);
  });

  it('in one side of an OR leaves the other side to answer', () => {
    expect(read(`has:acme/notes/note OR has:${TICKET}`).ids).toEqual(['a']);
  });

  it("of a needs-you type holds of no session, even one still holding a reason of that type, which a plugin switched off keeps", () => {
    const fields = coreFields(ticketsNeedsYou(), [OFF]);
    const query = parseQuery('needs:acme/notes/stale', fields.fields, fields.formerly, fields.out);
    expect(query.problems).toEqual([]);
    const kept = facts({ reasons: (s) => (s.id === 'a' ? [{ type: 'acme/notes/stale', at: 1, link: { kind: 'acme/notes/note', key: 'n1' } }] : []) });
    expect(matches(a, query, fields, kept)).toBe(false);
  });

  it('of a plugin in force with no such name is still a problem, and so is a plugin nobody has', () => {
    expect(read('has:acme/tickets/nothing').problems).toEqual(['acme/tickets/nothing is not a value of has:.']);
    expect(read('has:acme/nobody/thing').problems).toEqual(['acme/nobody/thing is not a value of has:.']);
    expect(read('acme/nobody/thing:x').problems).toEqual(['There is no field acme/nobody/thing:.']);
  });

  it("leaves a view naming one read, as main's check of the views reads it, and names one of a plugin nobody has", () => {
    const view = (query: string) => [{ name: 'noted.jsonc', json: { id: 'noted', name: 'Noted', query, groupBy: 'none', sort: 'activity' } }];
    expect(viewsOf(view('has:acme/notes/note'), coreFields(ticketsNeedsYou(), [OFF])).problems).toEqual([]);
    expect(viewsOf(view('has:acme/nobody/thing'), coreFields(ticketsNeedsYou(), [OFF])).problems).toHaveLength(1);
  });

  it("holds as written again once the plugin is in force, its session field among has:'s values", () => {
    registerSessionFields([sessionFieldOf('acme/notes', { id: 'note', kind: 'has', words: 'a note', from: '', search: false, pill: null, icon: 'list' })]);
    const fields = coreFields(ticketsNeedsYou());
    const query = parseQuery('has:acme/notes/note', fields.fields, fields.formerly, fields.out);
    expect([query.problems, query.idle]).toEqual([[], []]);
    expect(matches(a, query, fields, facts({ sessionData: (_plugin, s) => (s.id === 'a' ? 'kept' : undefined) }))).toBe(true);
  });
});
