import { describe, expect, it, vi } from 'vitest';

/** The registry as a process has it before its start-up gives it anything. */
async function unregistered(): Promise<typeof import('../../../../src/shared/links/registry')> {
  vi.resetModules();
  return import('../../../../src/shared/links/registry');
}

describe('the kinds of link', () => {
  it('are refused to a reader before any were given, rather than read as none', async () => {
    const registry = await unregistered();
    expect(() => registry.linkKinds()).toThrow(/No kinds of link were registered/);
    registry.registerKinds([]);
    expect(registry.linkKinds()).toEqual([]);
  });

  it('refuse two kinds with one id', async () => {
    const registry = await unregistered();
    const kind = { id: 'story', has: null, fields: [] };
    expect(() => registry.registerKinds([kind, kind])).toThrow(/share an id/);
  });
});
