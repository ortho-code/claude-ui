import { needsYouDir } from '#app/files';
import { describe, it, expect } from 'vitest';
import { linkKinds } from '../../../../src/shared/links/registry';
import { coreFields } from '../../../../src/shared/query/fields';
import { needsYouRegistry } from '../../../../src/shared/status/needs-you';
import { needsYouFromFiles, withChangesChecked, withQueriesChecked } from '../../../../src/shared/status/type-queries';
import { jsoncFilesIn } from '../../../renderer/support/bundled';
import { TICKET, TICKETS, ticketsNeedsYou } from '../../../tickets';

/** The fixture's type of a blocked ticket, by its full name. */
const BLOCKED = `${TICKETS}/ticket.blocked`;

const category = { name: 'c.jsonc', json: { kind: 'category', id: 'c', label: 'c', order: 1 } };
const type = (id: string, more: object) => ({ name: `${id}.jsonc`, json: { kind: 'type', id, label: id, category: 'c', ...more } });

describe("the needs-you types' queries, checked", () => {
  it("reads every query of the types the app ships and of a plugin's placed among them, each of the plugin's firing per link of its kind", () => {
    expect(needsYouFromFiles(jsoncFilesIn(needsYouDir)).problems).toEqual([]);
    const placed = ticketsNeedsYou();
    const { registry, problems } = withQueriesChecked(placed, coreFields(placed), linkKinds().map((kind) => kind.id));
    expect(problems).toEqual([]);
    expect(registry.types.filter((each) => each.of === TICKET).map((each) => each.id)).toEqual(['blocked', 'commented', 'done', 'dropped', 'failing', 'rejected', 'reopened', 'review'].map((change) => `${TICKETS}/ticket.${change}`));
  });

  it('leaves out a type of a kind of link there is not, or whose query or query before does not read, and names it; an event type has none to check', () => {
    const { registry: read } = needsYouRegistry([
      category,
      type('a.fine', { of: TICKET, when: `${TICKET}.state:blocked` }),
      type('b.kind', { of: 'story', when: `${TICKET}.state:blocked` }),
      type('c.when', { of: TICKET, when: `${TICKET}.state:sideways` }),
      type('d.from', { of: TICKET, when: `${TICKET}.state:open`, from: 'OR' }),
      type('e.event', {}),
    ]);
    const { registry, problems } = withQueriesChecked(read, coreFields(read), [TICKET]);
    expect(registry.types.map((each) => each.id)).toEqual(['a.fine', 'e.event']);
    expect(problems).toHaveLength(3);
    expect(problems[0]).toBe('"b.kind": "of" is "story", which no kind of link has as its id');
    expect(problems[1]).toMatch(/^"c\.when": "when" does not read: /);
    expect(problems[2]).toMatch(/^"d\.from": "from" does not read: /);
  });

  it("names a needsYou entry that changes a type's query to one that does not read", () => {
    const bundled = ticketsNeedsYou();
    expect(withChangesChecked(bundled, { [BLOCKED]: { when: `${TICKET}.state:blocked -${TICKET}.state:stale` } }).problems).toEqual([]);
    const { problems } = withChangesChecked(bundled, { [BLOCKED]: { when: `${TICKET}.state:sideways` } });
    expect(problems).toHaveLength(1);
    expect(problems[0]?.startsWith(`"${BLOCKED}": "when" does not read: `)).toBe(true);
  });

  it('uses a needsYou entry whose query names a field of a plugin not in force, which holds of nothing meanwhile, and names one of a plugin nobody has', () => {
    const bundled = ticketsNeedsYou();
    const changes = { [BLOCKED]: { when: `${TICKET}.state:blocked -acme/notes/note.state:open` } };
    expect(withChangesChecked(bundled, changes, [{ name: 'acme/notes', why: 'it is switched off in the settings' }]).problems).toEqual([]);
    expect(withChangesChecked(bundled, changes).problems).toHaveLength(1);
  });

  it("names a needsYou entry that gives a plugin's type a role its kind does not name", () => {
    const bundled = ticketsNeedsYou();
    expect(withChangesChecked(bundled, { [BLOCKED]: { roles: ['owner'] } }).problems).toEqual([]);
    expect(withChangesChecked(bundled, { [BLOCKED]: { roles: ['boss'] } }).problems).toEqual([`"${BLOCKED}": "roles" names "boss", which is not one of "owner", "watcher"`]);
  });
});
