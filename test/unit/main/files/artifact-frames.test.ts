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
import { jsonl, projectsDir, testHome } from '../sessions/sessions-home';

const pad = path.join(testHome, 'artifact-pad');
const PAGE = path.join(pad, 'page.html');
const PUBLISHED = '2026-02-01T09:00:00.000Z';

/** A transcript recording `source` published as the artifact at `url`. */
const published = (url: string, source: string): string =>
  jsonl(
    { type: 'user', uuid: 'u1', cwd: testHome, message: { content: 'draw it' } },
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 'p1', name: 'Artifact', input: { file_path: source } }] } },
    { type: 'user', timestamp: PUBLISHED, message: { content: [{ type: 'tool_result', tool_use_id: 'p1', content: 'done' }] }, toolUseResult: { url, path: source, title: 'Page', seq: 1 } },
  );

beforeAll(async () => {
  const dir = path.join(projectsDir, '-artifact-frames');
  await fs.mkdir(path.join(pad, 'assets'), { recursive: true });
  await fs.writeFile(PAGE, '<title>Page</title><link rel="stylesheet" href="assets/style.css">');
  await fs.writeFile(path.join(pad, 'assets', 'style.css'), 'body { color: red }');
  await fs.writeFile(path.join(testHome, 'secret.txt'), 'outside');
  await fs.symlink(path.join(testHome, 'secret.txt'), path.join(pad, 'link.txt'));
  // Written before the publish, so the page counts as unchanged since.
  utimesSync(PAGE, new Date('2026-01-01'), new Date('2026-01-01'));
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, 'pub.jsonl'), published('https://claude.ai/artifact/page', PAGE));
  await fs.writeFile(path.join(dir, 'gone.jsonl'), published('https://claude.ai/artifact/gone', path.join(pad, 'gone.html')));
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
