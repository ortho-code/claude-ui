import { promises as fs } from 'node:fs';
import * as path from 'node:path';

/** The content type a served file is sent with, by its extension; any other is sent as bytes. */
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

/** The file `asked` names inside `folder`, read, with its content type; null for one outside the folder or not there. */
export async function servedFile(folder: string, asked: string): Promise<{ body: Buffer<ArrayBuffer>; type: string } | null> {
  // Both by their real paths, so neither `..` nor a link inside the folder reaches a file outside it.
  const [root, file] = await Promise.all([fs.realpath(folder).catch(() => null), fs.realpath(path.resolve(folder, asked)).catch(() => null)]);
  if (!root || !file) return null;
  const inside = path.relative(root, file);
  if (inside.startsWith('..') || path.isAbsolute(inside)) return null;
  const body = await fs.readFile(file).catch(() => null);
  return body ? { body, type: TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream' } : null;
}
