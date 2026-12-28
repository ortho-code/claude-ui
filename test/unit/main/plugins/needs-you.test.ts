import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const { logged } = vi.hoisted(() => ({ logged: [] as string[] }));
vi.mock('../../../../src/main/logs/log', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/main/logs/log')>()),
  log: (level: string, area: string, message: string) => logged.push(`${level} ${area} ${message}`),
}));

import { registerAppKinds } from '../../../../src/kinds';
import { withPluginTypes } from '../../../../src/main/plugins/needs-you';
import type { LoadedPlugin } from '../../../../src/main/plugins/runs';
import type { KindManifest } from '../../../../src/shared/plugins/contract';
import type { NeedsYouFile } from '../../../../src/shared/status/needs-you';
import { appNeedsYou } from '../../../renderer/support/bundled';
import { kindManifest } from '../../../plugins';
import { registerMainKinds } from '../../../tickets';

const ticket: KindManifest = kindManifest('ticket', {
  roles: [{ value: 'owner', words: 'yours' }],
  fields: [{ name: 'state', words: 'its state', values: [{ value: 'blocked', words: 'blocked', tokens: false }] }],
});

beforeAll(() => registerAppKinds([ticket]));
afterAll(registerMainKinds);

/** A plugin of the kind `ticket`, named `name`, whose `needs-you/` folder holds `files`. */
const plugin = (files: NeedsYouFile[], name = 'tickets'): LoadedPlugin => ({ name, dir: `/plugins/${name}`, revision: 'r', unread: null, added: [], needsYou: files, views: { files: [], unread: [] }, options: {}, manifest: { name: 'tickets', version: '1.0.0', title: 'Tickets', description: null, author: null, requires: [], recommends: [], needsYou: [], panels: [], views: [], links: { kinds: [ticket], adds: [], records: [], run: 'links.mjs', interval: null, focus: null }, options: [], window: null, opens: null, main: null, tokens: {}, sessionFields: [], sorts: [], marks: [], holds: null, groupings: [], nestings: [] } });
const category = (id: string, order: number): NeedsYouFile => ({ name: `needs-you/${id}.jsonc`, json: { kind: 'category', id, label: id, order } });
const file = (id: string, more: object = {}): NeedsYouFile => ({ name: `needs-you/${id}.jsonc`, json: { kind: 'type', id, label: id, category: 'back-to-work', of: 'ticket', when: 'ticket.state:blocked', ...more } });

describe('withPluginTypes', () => {
  it("adds a plugin's types to the app's, in the order of their ids, the app's categories as they were", () => {
    const app = appNeedsYou();
    const joined = withPluginTypes(app, [plugin([file('ticket.blocked', { roles: ['owner'] })])]);
    expect(joined.categories).toEqual(app.categories);
    expect(joined.types.map((type) => type.id)).toEqual([...app.types.map((type) => type.id), 'tickets/ticket.blocked'].sort());
  });

  it('leaves out, and logs, a type whose query does not read, and one with a role its kind does not have', () => {
    logged.length = 0;
    const joined = withPluginTypes(appNeedsYou(), [plugin([file('ticket.odd', { when: 'ticket.state:gone' }), file('ticket.boss', { roles: ['boss'] })])]);
    expect(joined.types.some((type) => type.of === 'ticket')).toBe(false);
    expect(logged).toEqual([
      'warn plugin plugins/tickets/needs-you/ticket.boss.jsonc: "roles" names "boss", which is not one of "owner"',
      `warn plugin a plugin's type "tickets/ticket.odd": "when" does not read: gone is not a value of ticket.state:.`,
    ]);
  });

  it("places every plugin's categories among the app's before any type, so a type may file under a category of a plugin read after it", () => {
    const app = appNeedsYou();
    const joined = withPluginTypes(app, [plugin([file('ticket.triaged', { category: 'tickets/triage' })], 'boards'), plugin([category('triage', 15), file('ticket.blocked', { category: 'tickets/triage' })])]);
    expect(joined.categories.map((one) => one.id)).toEqual([...app.categories.filter((one) => one.order <= 15), { id: 'tickets/triage' }, ...app.categories.filter((one) => one.order > 15)].map((one) => one.id));
    expect(joined.types.filter((type) => type.category === 'tickets/triage').map((type) => type.id)).toEqual(['boards/ticket.triaged', 'tickets/ticket.blocked']);
  });

  it("reads a category whose own id the app's has beside the app's, by the plugin's full name, logging nothing", () => {
    logged.length = 0;
    const app = appNeedsYou();
    const joined = withPluginTypes(app, [plugin([category('back-to-work', 99)])]);
    expect(joined.categories.map((one) => one.id).filter((id) => id.endsWith('back-to-work'))).toEqual(['back-to-work', 'tickets/back-to-work']);
    expect(logged).toEqual([]);
  });

  it('gives the app its own types, unchanged, without any plugin', () => {
    const app = appNeedsYou();
    expect(withPluginTypes(app, [])).toBe(app);
  });
});
