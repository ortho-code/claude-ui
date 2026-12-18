import { describe, it, expect, vi } from 'vitest';

vi.mock('electron', async () => (await import('../sessions/sessions-home')).electronStub);
vi.mock('../../../../src/main/logs/log', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/main/logs/log')>()),
  ...(await import('../sessions/sessions-home')).logStub,
}));
vi.mock('node:os', async () => (await import('../sessions/sessions-home')).osStub);

import { emptyLinks } from '../../../../src/main/plugins/delivery';
import { readLinks, writeLinks } from '../../../../src/main/plugins/links-store';
import type { StoredLink } from '../../../../src/shared/plugins/stored-link';

const link = (kind: string): StoredLink => ({ kind, key: 'T-1', label: 'T-1', details: [], muted: false, opens: { url: 'https://tickets.acme.test/T-1' }, role: null, settled: null });

describe("a plugin's stored links", () => {
  it('are read back as written while every kind is named in full', async () => {
    const kept = { ...emptyLinks(), revision: 'r1', sessions: { s1: [link('acme/tickets/ticket')] }, known: { 'acme/tickets/ticket': { 'T-1': { names: ['1'] } } } };
    await writeLinks('acme/tickets', kept);
    expect(await readLinks('acme/tickets')).toEqual(kept);
  });

  it('read as none, so the next run is handed every session, where a link or what is known names a kind bare, as before names were full', async () => {
    await writeLinks('acme/tickets', { ...emptyLinks(), revision: 'r1', sessions: { s1: [link('ticket')] } });
    expect(await readLinks('acme/tickets')).toEqual(emptyLinks());
    await writeLinks('acme/tickets', { ...emptyLinks(), revision: 'r1', known: { ticket: {} } });
    expect(await readLinks('acme/tickets')).toEqual(emptyLinks());
  });
});
