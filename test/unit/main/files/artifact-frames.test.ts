import { describe, it, expect, beforeAll, vi } from 'vitest';
import { promises as fs, utimesSync } from 'node:fs';
import * as path from 'node:path';

vi.mock('electron', async () => ({ ...(await import('../sessions/sessions-home')).electronStub, ipcMain: { handle: vi.fn() }, protocol: { handle: vi.fn(), registerSchemesAsPrivileged: vi.fn() } }));
vi.mock('../../../../src/main/logs/log', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/main/logs/log')>()),
  ...(await import('../sessions/sessions-home')).logStub,
}));
vi.mock('node:os', async () => (await import('../sessions/sessions-home')).osStub);

import { frameFor, PAGE_POLICY, serve } from '../../../../src/main/files/artifact-frames';
import { emptyLinks } from '../../../../src/main/plugins/delivery';
import { writeLinks } from '../../../../src/main/plugins/links-store';
import { startPlugins } from '../../../../src/main/plugins/runs';
import { ARTIFACTS_PLUGIN_DIR, artifactsManifest, storedArtifacts } from '../../../plugins';
import { testHome } from '../sessions/sessions-home';

const pad = path.join(testHome, 'artifact-pad');
const PAGE = path.join(pad, 'page.html');
const PUBLISHED = '2026-02-01T09:00:00.000Z';

/** `source` published as the artifact at `url`, as the artifacts plugin stores its link. */
const published = (url: string, source: string) => storedArtifacts([{ url, title: 'Page', seq: 1, source, at: PUBLISHED }]);

beforeAll(async () => {
  await fs.mkdir(path.join(pad, 'assets'), { recursive: true });
  await fs.writeFile(PAGE, '<title>Page</title><link rel="stylesheet" href="assets/style.css">');
  await fs.writeFile(path.join(pad, 'assets', 'style.css'), 'body { color: red }');
  await fs.writeFile(path.join(testHome, 'secret.txt'), 'outside');
  await fs.symlink(path.join(testHome, 'secret.txt'), path.join(pad, 'link.txt'));
  // Written before the publish, so the page counts as unchanged since.
  utimesSync(PAGE, new Date('2026-01-01'), new Date('2026-01-01'));
  await writeLinks('artifacts', { ...emptyLinks(), sessions: { pub: published('https://claude.ai/artifact/page', PAGE), gone: published('https://claude.ai/artifact/gone', path.join(pad, 'gone.html')) } });
  startPlugins([{ name: 'artifacts', dir: ARTIFACTS_PLUGIN_DIR, manifest: artifactsManifest, revision: 'test' }]);
});

describe('frameFor', () => {
  it('gives a frame only for an artifact the session published, at an address naming no folder', async () => {
    const frame = await frameFor('pub', 'https://claude.ai/artifact/page');
    expect(frame).toMatchObject({ gone: false, changed: false, published: true });
    expect(frame.src).toMatch(/^claude-ui-artifact:\/\/[0-9a-f]{32}\/page\.html\?at=\d+$/);
    expect(frame.src).not.toContain(pad);
    expect(await frameFor('pub', 'https://claude.ai/artifact/other')).toEqual({ src: null, gone: false, changed: false, published: false });
    expect(await frameFor('nobody', 'https://claude.ai/artifact/page')).toEqual({ src: null, gone: false, changed: false, published: false });
  });

  it('says a source no longer on disk is gone, and one changed after the publish is changed', async () => {
    expect(await frameFor('gone', 'https://claude.ai/artifact/gone')).toEqual({ src: null, gone: true, changed: false, published: true });
    utimesSync(PAGE, new Date('2026-03-01'), new Date('2026-03-01'));
    expect(await frameFor('pub', 'https://claude.ai/artifact/page')).toMatchObject({ changed: true });
    utimesSync(PAGE, new Date('2026-01-01'), new Date('2026-01-01'));
  });
});

describe('serve', () => {
  /** The frame's address up to its path: the scheme and its token. */
  const origin = async (): Promise<string> => (await frameFor('pub', 'https://claude.ai/artifact/page')).src!.replace(/\/page\.html\?.*$/, '');

  it('serves the page and the files beside it, each with the page policy', async () => {
    const at = await origin();
    const page = await serve(`${at}/page.html`);
    expect(page.status).toBe(200);
    expect(page.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(page.headers.get('content-security-policy')).toBe(PAGE_POLICY);
    const style = await serve(`${at}/assets/style.css`);
    expect(await style.text()).toBe('body { color: red }');
    expect(style.headers.get('content-type')).toBe('text/css; charset=utf-8');
  });

  it('serves nothing outside the folder, by a climb or a link, and nothing for a token it never gave', async () => {
    const at = await origin();
    expect((await serve(`${at}/%2E%2E/secret.txt`)).status).toBe(404);
    expect((await serve(`${at}/assets/..%2F..%2Fsecret.txt`)).status).toBe(404);
    expect((await serve(`${at}/link.txt`)).status).toBe(404);
    expect((await serve('claude-ui-artifact://0123456789abcdef0123456789abcdef/page.html')).status).toBe(404);
  });
});
