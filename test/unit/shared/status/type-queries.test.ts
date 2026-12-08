import { describe, it, expect } from 'vitest';
import { coreFields } from '../../../../src/shared/query/fields';
import { needsYouRegistry } from '../../../../src/shared/status/needs-you';
import { needsYouFromFiles, withChangesChecked, withQueriesChecked } from '../../../../src/shared/status/type-queries';
import { bundledFiles } from '../../../renderer/support/bundled';
import { registerAppKinds } from '../../../../src/kinds';
import { appPluginKinds, kindManifest } from '../../../plugins';

/** The needs-you files the app ships, then the pull-requests plugin's, which main places among them. */
const shipped = () => [...bundledFiles('needs-you'), ...bundledFiles('plugins/claude-ui/pull-requests/needs-you')];

const ticket = kindManifest('ticket', {
  roles: [{ value: 'owner', words: 'yours' }],
  fields: [{ name: 'state', words: 'its state', values: [{ value: 'blocked', words: 'blocked', tokens: false }] }],
});

const category = { name: 'c.jsonc', json: { kind: 'category', id: 'c', label: 'c', order: 1 } };
const type = (id: string, more: object) => ({ name: `${id}.jsonc`, json: { kind: 'type', id, label: id, category: 'c', ...more } });

describe("the needs-you types' queries, checked", () => {
  it("reads every query of the types the app ships and of the pull-requests plugin's, each of the nine PR types firing per PR", () => {
    const { registry, problems } = needsYouFromFiles(shipped());
    expect(problems).toEqual([]);
    expect(registry.types.filter((each) => each.of === 'pr').map((each) => each.id)).toEqual([
      'pr.approved',
      'pr.changes-requested',
      'pr.checks-failed',
      'pr.closed',
      'pr.conflict',
      'pr.merged',
      'pr.new-commits',
      'pr.reopened',
      'pr.review-requested',
    ]);
  });

  it('leaves out a type of a kind of link there is not, or whose query or query before does not read, and names it; an event type has none to check', () => {
    const { registry: read } = needsYouRegistry([
      category,
      type('a.fine', { of: 'pr', when: 'pr.state:conflict' }),
      type('b.kind', { of: 'story', when: 'pr.state:conflict' }),
      type('c.when', { of: 'pr', when: 'pr.state:sideways' }),
      type('d.from', { of: 'pr', when: 'pr.state:open', from: 'OR' }),
      type('e.event', {}),
    ]);
    const { registry, problems } = withQueriesChecked(read, coreFields(read), ['pr']);
    expect(registry.types.map((each) => each.id)).toEqual(['a.fine', 'e.event']);
    expect(problems).toHaveLength(3);
    expect(problems[0]).toBe('"b.kind": "of" is "story", which no kind of link has as its id');
    expect(problems[1]).toMatch(/^"c\.when": "when" does not read: /);
    expect(problems[2]).toMatch(/^"d\.from": "from" does not read: /);
  });

  it("names a needsYou entry that changes a type's query to one that does not read", () => {
    const { registry: bundled } = needsYouFromFiles(shipped());
    expect(withChangesChecked(bundled, { 'pr.conflict': { when: 'pr.state:conflict -pr.state:draft' } }).problems).toEqual([]);
    const { problems } = withChangesChecked(bundled, { 'pr.conflict': { when: 'pr.state:sideways' } });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^"pr\.conflict": "when" does not read: /);
  });

  it("names a needsYou entry that gives a plugin's type a role its kind does not name", () => {
    registerAppKinds([...appPluginKinds(), ticket]);
    try {
      const { registry: bundled } = needsYouFromFiles([...bundledFiles('needs-you'), type('ticket.blocked', { category: 'back-to-work', of: 'ticket', when: 'ticket.state:blocked' })]);
      expect(withChangesChecked(bundled, { 'ticket.blocked': { roles: ['owner'] } }).problems).toEqual([]);
      expect(withChangesChecked(bundled, { 'ticket.blocked': { roles: ['boss'] } }).problems).toEqual(['"ticket.blocked": "roles" names "boss", which is not one of "owner"']);
    } finally {
      registerAppKinds(appPluginKinds());
    }
  });
});
