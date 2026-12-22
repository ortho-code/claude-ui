import { describe, expect, it } from 'vitest';
import { store } from '../../../../src/renderer/state/app';
import { rowStateLines } from '../../../../src/renderer/status/status-dot';
import { wasRunning } from '../fixtures';

const view = (over: Partial<ReturnType<typeof store.get>>): ReturnType<typeof store.get> => ({ ...store.get(), ...over });

describe('rowStateLines', () => {
  it("lists every state a row lists under its title: its status, then each reason bare, read where a plugin's hold holds it back", () => {
    const held = { pluginSessionData: new Map([['acme/later', new Map([['a', { holds: true }]])]]), pluginHolds: [{ plugin: 'acme/later', from: '/holds' }] };
    const lines = rowStateLines('a', view({ statuses: new Map([['a', 'busy']]), needsYou: new Map([['a', [wasRunning]]]), ...held }));
    expect(lines.map((line) => line.text)).toEqual(['Working', 'Was running when the app quit (read)']);
  });

  it('says which lines its dot shows read', () => {
    const lines = rowStateLines('a', view({ statuses: new Map([['a', 'waiting']]), acked: new Set(['a']) }));
    expect(lines).toEqual([{ text: 'Waiting for you (read)', read: true }]);
  });

  it('lists nothing for a session with nothing to report', () => {
    expect(rowStateLines('a', view({}))).toEqual([]);
  });
});
