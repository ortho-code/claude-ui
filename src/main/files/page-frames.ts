import { randomBytes } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { ipcMain, protocol } from 'electron';
import { PAGE_SCHEME, type PageFrame } from '../../shared/editor/pages';
import type { KindPage } from '../../shared/plugins/contract';
import { linkPageOf, type LinkPage } from '../plugins/page-links';
import { servedFile } from './served';
import { pluginLinksNow } from '../plugins/runs';
import { letPast } from '../window/network';

/**
 * A LINK'S PAGE IN THE EDITOR, served from the folder of the file it is shown from, under an address scheme only the app's windows load (decisions 0302, 0330).
 * The window asks for a frame by session and url, and gets one only for a page a stored link of that session opens in the Editor; the frame's address names a random token rather than the folder, so a page can reach the files of its own folder and below, and nothing else on disk.
 * Every response carries the page's own content security policy: its own folder, the scripts, stylesheets and fonts of the hosts the link's kind declares (`KindPage`), and nothing sent anywhere else.
 */

/** The folder each frame's token serves, the page it opens on, and the policy its responses carry, by token; one token per page, kept for the run. */
const frames = new Map<string, { folder: string; page: string; policy: string }>();
const tokens = new Map<string, string>();

/** The content security policy of a page of a kind that declares `page`: its own folder, and the hosts the kind declares for scripts, stylesheets and fonts. */
export function pagePolicy(page: KindPage): string {
  const hosts = (list: readonly string[]): string => list.map((host) => ` ${host}`).join('');
  return [
    "default-src 'none'",
    `script-src 'self' 'unsafe-inline'${hosts(page.scripts)}`,
    `style-src 'self' 'unsafe-inline'${hosts(page.styles)}`,
    `font-src 'self' data:${hosts(page.fonts)}`,
    "img-src 'self' data: blob:",
    "media-src 'self' data: blob:",
    "connect-src 'self'",
    "worker-src 'self' blob:",
    "frame-src 'none'",
    "form-action 'none'",
    "base-uri 'self'",
  ].join('; ');
}

/** What a response that finds no page carries: no host at all. */
const NO_PAGE_POLICY = pagePolicy({ scripts: [], styles: [], fonts: [] });

/**
 * Declares the scheme as one a page can be loaded from with an origin of its own, which only works before the app is ready.
 * `fetch` and CORS let a page fetch the files beside it, since a sandboxed page's origin is opaque and so never its files' own.
 */
export function declarePageScheme(): void {
  protocol.registerSchemesAsPrivileged([{ scheme: PAGE_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);
}

/** Serves the frames, once the app is ready, and answers the window's asks for one. */
export function registerPageFrames(): void {
  protocol.handle(PAGE_SCHEME, (request) => serve(request.url));
  ipcMain.handle('pages:frame', (_event, session: unknown, url: unknown) => (typeof session === 'string' && typeof url === 'string' ? frameFor(session, url) : NO_FRAME));
}

const NO_FRAME: PageFrame = { src: null, gone: false, changed: false, linked: false };

/** The frame for the page at `url` that a link of session `session` opens in the Editor: its address, or none where its file is gone or no link of the session opens it. */
export async function frameFor(session: string, url: string): Promise<PageFrame> {
  const page = await linkedBy(session, url);
  if (!page) return NO_FRAME;
  const stat = await fs.stat(page.source).catch(() => null);
  if (!stat?.isFile()) return { src: null, gone: true, changed: false, linked: true };
  await letPast(page.hosts);
  const changed = page.at !== '' && stat.mtimeMs > Date.parse(page.at);
  const key = `${session}\n${url}`;
  const token = tokens.get(key) ?? randomBytes(16).toString('hex');
  tokens.set(key, token);
  frames.set(token, { folder: path.dirname(page.source), page: path.basename(page.source), policy: pagePolicy(page.hosts) });
  // The file's time in the address, so a frame drawn from an older file is told apart from one of the file as it is now.
  return { src: `${PAGE_SCHEME}://${token}/${encodeURIComponent(path.basename(page.source))}?at=${Math.trunc(stat.mtimeMs)}`, gone: false, changed, linked: true };
}

/** The page at `url` as a stored link of session `session` opens it in the Editor; undefined where none does. */
async function linkedBy(session: string, url: string): Promise<LinkPage | undefined> {
  return linkPageOf(await pluginLinksNow(), session, url);
}

/** The response to a frame's request for `url`: a file of its token's folder, or 404 for anything outside it or not there. */
export async function serve(url: string): Promise<Response> {
  const parsed = new URL(url);
  const frame = frames.get(parsed.hostname);
  if (!frame) return notFound();
  const asked = decodeURIComponent(parsed.pathname).replace(/^\/+/, '') || frame.page;
  const served = await servedFile(frame.folder, asked);
  if (!served) return notFound();
  return new Response(served.body, { headers: { 'content-type': served.type, 'content-security-policy': frame.policy, 'cache-control': 'no-store', 'access-control-allow-origin': '*' } });
}

const notFound = (): Response => new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'content-security-policy': NO_PAGE_POLICY } });
