import { randomBytes } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { ipcMain, protocol } from 'electron';
import { ARTIFACT_SCHEME, type ArtifactFrame } from '../../shared/editor/artifacts';
import type { SessionArtifact } from '../../shared/types';
import { findTranscript } from '../sessions/sessions';
import { summarizeFile } from '../sessions/summary';

/**
 * AN ARTIFACT'S PAGE IN THE EDITOR, served from the folder of the file it was published from, under an address scheme only the app's windows load (decision 0301).
 * The window asks for a frame by session and url, and gets one only for an artifact that session's transcript records publishing; the frame's address names a random token rather than the folder, so a page can reach the files of its own folder and below, and nothing else on disk.
 * Every response carries the page's own content security policy: scripts from the hosts claude.ai lets an artifact load them from, stylesheets and fonts from Google Fonts, and nothing sent anywhere else.
 */

/** The folder each frame's token serves and the page it opens on, by token; one token per artifact, kept for the run. */
const frames = new Map<string, { folder: string; page: string }>();
const tokens = new Map<string, string>();

/** The hosts claude.ai lets an artifact load scripts from. */
const SCRIPT_HOSTS = ['https://cdnjs.cloudflare.com', 'https://cdn.jsdelivr.net/npm/', 'https://unpkg.com', 'https://cdn.tailwindcss.com', 'https://code.jquery.com'];

export const PAGE_POLICY = [
  "default-src 'none'",
  `script-src 'self' 'unsafe-inline' ${SCRIPT_HOSTS.join(' ')}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "media-src 'self' data: blob:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "frame-src 'none'",
  "form-action 'none'",
  "base-uri 'self'",
].join('; ');

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.pdf': 'application/pdf',
};

/**
 * Declares the scheme as one a page can be loaded from with an origin of its own, which only works before the app is ready.
 * `fetch` and CORS let a page fetch the files beside it, since a sandboxed page's origin is opaque and so never its files' own.
 */
export function declareArtifactScheme(): void {
  protocol.registerSchemesAsPrivileged([{ scheme: ARTIFACT_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);
}

/** Serves the frames, once the app is ready, and answers the window's asks for one. */
export function registerArtifactFrames(): void {
  protocol.handle(ARTIFACT_SCHEME, (request) => serve(request.url));
  ipcMain.handle('artifacts:frame', (_event, session: unknown, url: unknown) => (typeof session === 'string' && typeof url === 'string' ? frameFor(session, url) : NO_FRAME));
}

const NO_FRAME: ArtifactFrame = { src: null, gone: false, changed: false, published: false };

/** The frame for the artifact at `url` that session `session` published: its address, or none where its source is gone or no publish of it is recorded. */
export async function frameFor(session: string, url: string): Promise<ArtifactFrame> {
  const artifact = await publishedBy(session, url);
  if (!artifact) return NO_FRAME;
  const stat = await fs.stat(artifact.source).catch(() => null);
  if (!stat?.isFile()) return { src: null, gone: true, changed: false, published: true };
  const changed = artifact.at !== '' && stat.mtimeMs > Date.parse(artifact.at);
  const key = `${session}\n${url}`;
  const token = tokens.get(key) ?? randomBytes(16).toString('hex');
  tokens.set(key, token);
  frames.set(token, { folder: path.dirname(artifact.source), page: path.basename(artifact.source) });
  // The file's time in the address, so a frame drawn from an older file is told apart from one of the file as it is now.
  return { src: `${ARTIFACT_SCHEME}://${token}/${encodeURIComponent(path.basename(artifact.source))}?at=${Math.trunc(stat.mtimeMs)}`, gone: false, changed, published: true };
}

/** The artifact at `url` as the transcript of session `session` records its latest publish; undefined where it records none. */
async function publishedBy(session: string, url: string): Promise<SessionArtifact | undefined> {
  const transcript = await findTranscript(session);
  const read = transcript ? await summarizeFile(transcript).catch(() => null) : null;
  return read?.summary.artifacts.find((artifact) => artifact.url === url);
}

/** The response to a frame's request for `url`: a file of its token's folder, or 404 for anything outside it or not there. */
export async function serve(url: string): Promise<Response> {
  const parsed = new URL(url);
  const frame = frames.get(parsed.hostname);
  if (!frame) return notFound();
  const asked = decodeURIComponent(parsed.pathname).replace(/^\/+/, '') || frame.page;
  // Both by their real paths, so neither `..` nor a link inside the folder reaches a file outside it.
  const [folder, file] = await Promise.all([fs.realpath(frame.folder).catch(() => null), fs.realpath(path.resolve(frame.folder, asked)).catch(() => null)]);
  if (!folder || !file) return notFound();
  const inside = path.relative(folder, file);
  if (inside.startsWith('..') || path.isAbsolute(inside)) return notFound();
  const body = await fs.readFile(file).catch(() => null);
  if (!body) return notFound();
  return new Response(body, { headers: { 'content-type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream', 'content-security-policy': PAGE_POLICY, 'cache-control': 'no-store', 'access-control-allow-origin': '*' } });
}

const notFound = (): Response => new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'content-security-policy': PAGE_POLICY } });
