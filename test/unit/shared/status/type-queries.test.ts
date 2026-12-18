import { describe, it, expect } from 'vitest';
import { coreFields } from '../../../../src/shared/query/fields';
import { needsYouRegistry } from '../../../../src/shared/status/needs-you';
import { needsYouFromFiles, withChangesChecked, withQueriesChecked } from '../../../../src/shared/status/type-queries';
import { bundledFiles } from '../../../renderer/support/bundled';
import { TICKET, ticketTypeFiles } from '../../../tickets';

/** The needs-you files the app ships, then the tickets fixture's, which main would place among them. */
const shipped = () => [...bundledFiles('needs-you'), ...ticketTypeFiles()];

const category = { name: 'c.jsonc', json: { kind: 'category', id: 'c', label: 'c', order: 1 } };
const type = (id: string, more: object) => ({ name: `${id}.jsonc`, json: { kind: 'type', id, label: id, category: 'c', ...more } });

describe("the needs-you types' queries, checked", () => {
  it("reads every query of the types the app ships and of a plugin's placed among them, each of the plugin's firing per link of its kind", () => {
    const { registry, problems } = needsYouFromFiles(shipped());
    expect(problems).toEqual([]);
    expect(registry.types.filter((each) => each.of === TICKET).map((each) => each.id)).toEqual(['ticket.blocked', 'ticket.commented', 'ticket.done', 'ticket.dropped', 'ticket.failing', 'ticket.rejected', 'ticket.reopened', 'ticket.review']);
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
    const { registry: bundled } = needsYouFromFiles(shipped());
    expect(withChangesChecked(bundled, { 'ticket.blocked': { when: `${TICKET}.state:blocked -${TICKET}.state:stale` } }).problems).toEqual([]);
    const { problems } = withChangesChecked(bundled, { 'ticket.blocked': { when: `${TICKET}.state:sideways` } });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^"ticket\.blocked": "when" does not read: /);
  });

  it("names a needsYou entry that gives a plugin's type a role its kind does not name", () => {
    const { registry: bundled } = needsYouFromFiles(shipped());
    expect(withChangesChecked(bundled, { 'ticket.blocked': { roles: ['owner'] } }).problems).toEqual([]);
    expect(withChangesChecked(bundled, { 'ticket.blocked': { roles: ['boss'] } }).problems).toEqual(['"ticket.blocked": "roles" names "boss", which is not one of "owner", "watcher"']);
  });
});
