import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { pluginLinksDir } from '../paths';
import { writeFileAtomic } from '../files/atomic';
import { inTurn } from '../files/queue';
import { fsFailure, log } from '../logs/log';
import { bareOf } from '../../shared/plugins/full-names';
import { emptyLinks, LINKS_VERSION, type LinksFile } from './delivery';

/**
 * Each plugin's last good links, a file per plugin in the app's data folder, written by the app alone.
 * Read tolerantly: a file that does not parse, or is of another version, reads as empty, and the plugin's next run is handed every session and makes it again, since nothing in it is anything but that plugin's output.
 */

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

const fileOf = (plugin: string): string => path.join(pluginLinksDir, `${plugin}.json`);

/** A plugin's stored links; empty for one that has none yet, or whose file cannot be read. */
export async function readLinks(plugin: string): Promise<LinksFile> {
  const file = fileOf(plugin);
  let text: string;
  try {
    text = await fs.readFile(file, 'utf8');
  } catch (error) {
    const failure = fsFailure(error);
    if (failure) log('warn', 'plugin', `${file} unreadable: ${failure}`);
    return emptyLinks();
  }
  try {
    const json: unknown = JSON.parse(text);
    // A file kept before links carried what is known of them has neither field: it reads as knowing nothing, which the next run fills in.
    if (isObject(json) && json.version === LINKS_VERSION && typeof json.revision === 'string' && isObject(json.delivered) && isObject(json.sessions)) {
      const links = { known: {}, problem: null, ...(json as unknown as Partial<LinksFile>) } as LinksFile;
      if (!namesKindsBare(links)) return links;
      log('info', 'plugin', `${file} names its kinds as they were named before their names were full; ${plugin}'s next run makes it again`);
      return emptyLinks();
    }
  } catch {
    // Said below, as a file of another shape is.
  }
  log('warn', 'plugin', `${file} is not a links file this build reads; ${plugin}'s next run makes it again`);
  return emptyLinks();
}

/** Whether a links file kept by a build before kinds were named in full names one bare, `pr` for `claude-ui/pull-requests/pr` (decision 0375). */
const namesKindsBare = (links: LinksFile): boolean =>
  [...Object.values(links.sessions).flatMap((stored) => stored.map((link) => link.kind)), ...Object.keys(links.known)].some((kind) => bareOf(kind) === null);

/** Write a plugin's links whole, one write at a time per file. */
export function writeLinks(plugin: string, links: LinksFile): Promise<void> {
  const file = fileOf(plugin);
  return inTurn(file, async () => {
    // A folder per vendor, as a plugin's name has its vendor's before a slash.
    await fs.mkdir(path.dirname(file), { recursive: true });
    await writeFileAtomic(file, `${JSON.stringify(links)}\n`);
  });
}
