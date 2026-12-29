import { describe, it, expect, beforeAll, vi } from 'vitest';
import { promises as fs, utimesSync } from 'node:fs';
import * as path from 'node:path';

vi.mock('electron', async () => ({ ...(await import('../sessions/sessions-home')).electronStub, ipcMain: { handle: vi.fn() }, protocol: { handle: vi.fn(), registerSchemesAsPrivileged: vi.fn() } }));
vi.mock('../../../../src/main/logs/log', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/main/logs/log')>()),
  ...(await import('../sessions/sessions-home')).logStub,
}));
vi.mock('node:os', async () => (await import('../sessions/sessions-home')).osStub);
const { letPast } = vi.hoisted(() => ({ letPast: vi.fn(() => Promise.resolve()) }));
vi.mock('../../../../src/main/window/network', () => ({ letPast }));

import { frameFor, pagePolicy, serve } from '../../../../src/main/files/page-frames';
import { emptyLinks } from '../../../../src/main/plugins/delivery';
import { writeLinks } from '../../../../src/main/plugins/links-store';
import { startPlugins } from '../../../../src/main/plugins/runs';
import { linkPage, TICKETS, ticketsPlugin } from '../../../tickets';
import { testHome } from '../sessions/sessions-home';

const pad = path.join(testHome, 'page-pad');
const PAGE = path.join(pad, 'page.html');
const LINKED = '2026-02-01T09:00:00.000Z';

/** The page at `url`, shown from `source`, as the tickets plugin stores its link. */
const linked = (url: string, source: string) => [linkPage(url, source, LINKED)];

beforeAll(async () => {
  await fs.mkdir(path.join(pad, 'assets'), { recursive: true });
  await fs.writeFile(PAGE, '<title>Page</title><link rel="stylesheet" href="assets/style.css">');
  await fs.writeFile(path.join(pad, 'assets', 'style.css'), 'body { color: red }');
  await fs.writeFile(path.join(testHome, 'secret.txt'), 'outside');
  await fs.symlink(path.join(testHome, 'secret.txt'), path.join(pad, 'link.txt'));
  // Written before its link was given, so the page counts as unchanged since.
  utimesSync(PAGE, new Date('2026-01-01'), new Date('2026-01-01'));
  await writeLinks(TICKETS, { ...emptyLinks(), sessions: { pub: linked('https://pages.acme.test/page', PAGE), gone: linked('https://pages.acme.test/gone', path.join(pad, 'gone.html')) } });
  startPlugins([ticketsPlugin()]);
});

describe('frameFor', () => {
  it('gives a frame only for a page a link of the session opens, at an address naming no folder', async () => {
    const frame = await frameFor('pub', 'https://pages.acme.test/page');
    expect(frame).toMatchObject({ gone: false, changed: false, linked: true });
    expect(frame.src).toMatch(/^claude-ui-page:\/\/[0-9a-f]{32}\/page\.html\?at=\d+$/);
    expect(frame.src).not.toContain(pad);
    expect(await frameFor('pub', 'https://pages.acme.test/other')).toEqual({ src: null, gone: false, changed: false, linked: false });
    expect(await frameFor('nobody', 'https://pages.acme.test/page')).toEqual({ src: null, gone: false, changed: false, linked: false });
  });

  it("lets the windows connect to the hosts the page's kind declares, and to none for a page it gives no frame for", async () => {
    letPast.mockClear();
    await frameFor('pub', 'https://pages.acme.test/other');
    expect(letPast).not.toHaveBeenCalled();
    await frameFor('pub', 'https://pages.acme.test/page');
    expect(letPast.mock.calls).toEqual([[{ scripts: ['https://scripts.acme.test/lib/'], styles: ['https://styles.acme.test'], fonts: ['https://fonts.acme.test'] }]]);
  });

  it('says a file no longer on disk is gone, and one changed after its link was given is changed', async () => {
    expect(await frameFor('gone', 'https://pages.acme.test/gone')).toEqual({ src: null, gone: true, changed: false, linked: true });
    utimesSync(PAGE, new Date('2026-03-01'), new Date('2026-03-01'));
    expect(await frameFor('pub', 'https://pages.acme.test/page')).toMatchObject({ changed: true });
    utimesSync(PAGE, new Date('2026-01-01'), new Date('2026-01-01'));
  });
});

describe('serve', () => {
  /** The frame's address up to its path: the scheme and its token. */
  const origin = async (): Promise<string> => (await frameFor('pub', 'https://pages.acme.test/page')).src!.replace(/\/page\.html\?.*$/, '');

  it('serves the page and the files beside it, each with the policy of the hosts its link\'s kind declares', async () => {
    const at = await origin();
    const page = await serve(`${at}/page.html`);
    expect(page.status).toBe(200);
    expect(page.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(page.headers.get('content-security-policy')).toBe(pagePolicy({ scripts: ['https://scripts.acme.test/lib/'], styles: ['https://styles.acme.test'], fonts: ['https://fonts.acme.test'] }));
    const style = await serve(`${at}/assets/style.css`);
    expect(await style.text()).toBe('body { color: red }');
    expect(style.headers.get('content-type')).toBe('text/css; charset=utf-8');
  });

  it('serves nothing outside the folder, by a climb or a link, and nothing for a token it never gave', async () => {
    const at = await origin();
    expect((await serve(`${at}/%2E%2E/secret.txt`)).status).toBe(404);
    expect((await serve(`${at}/assets/..%2F..%2Fsecret.txt`)).status).toBe(404);
    expect((await serve(`${at}/link.txt`)).status).toBe(404);
    expect((await serve('claude-ui-page://0123456789abcdef0123456789abcdef/page.html')).status).toBe(404);
  });
});

describe('pagePolicy', () => {
  it('lets a page load from its own folder and the hosts its kind declares, each list on its own, and from no host where its kind declares none', () => {
    const policy = pagePolicy({ scripts: ['https://scripts.acme.test/lib/'], styles: ['https://styles.acme.test'], fonts: [] });
    expect(policy).toContain("script-src 'self' 'unsafe-inline' https://scripts.acme.test/lib/;");
    expect(policy).toContain("style-src 'self' 'unsafe-inline' https://styles.acme.test;");
    expect(policy).toContain("font-src 'self' data:;");
    expect(pagePolicy({ scripts: [], styles: [], fonts: [] })).not.toMatch(/https:/);
  });
});
