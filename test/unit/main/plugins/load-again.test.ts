import { describe, expect, it, vi } from 'vitest';

const { handlers, did, onDisk } = vi.hoisted(() => ({ handlers: new Map<string, (...args: unknown[]) => unknown>(), did: [] as unknown[], onDisk: { read: false } }));

vi.mock('electron', () => ({ ipcMain: { handle: (channel: string, fn: (...args: unknown[]) => unknown) => handlers.set(channel, fn) } }));
vi.mock('../../../../src/main/plugins/in-force', () => ({
  readAndTell: async () => {
    await Promise.resolve();
    onDisk.read = true;
  },
}));
vi.mock('../../../../src/main/plugins/host', () => ({ letHostStart: () => did.push('host') }));
vi.mock('../../../../src/main/plugins/scheme', () => ({ pluginWindowsNow: () => (onDisk.read ? ['as on disk'] : ['as before']) }));
vi.mock('../../../../src/main/plugins/windows', () => ({ tellEveryPage: (...args: unknown[]) => did.push(args) }));

import { registerLoadAgain } from '../../../../src/main/plugins/load-again';

describe('Load again in main', () => {
  it('answers the plugins as they are on disk now, lets the host start again, and tells every other page', async () => {
    registerLoadAgain();
    expect(await handlers.get('plugins:load-again')!({ sender: 'asking' }, 'acme/notepad')).toEqual(['as on disk']);
    expect(did).toEqual(['host', ['asking', 'plugins:loading-again', 'acme/notepad', ['as on disk']]]);
  });
});
