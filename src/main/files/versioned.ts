import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { errorText, fsFailure, log } from '../logs/log';

/**
 * A FILE OF THE APP'S OWN THAT IS ONE JSON OBJECT OF A VERSION, read tolerantly: one that does not parse, or is of another version, is kept beside itself under a name that says why rather than overwritten by the next write, so nothing is lost to a bad read.
 */

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** A file the app will not overwrite, kept beside itself under a name that says why. */
async function keepAside(file: string, text: string, why: 'corrupt' | 'unread', area: string): Promise<void> {
  const kept = `${file}.${why}-${Date.now()}.json`;
  try {
    await fs.writeFile(kept, text);
    await fs.rm(file, { force: true });
    log('warn', area, `${file} ${why === 'corrupt' ? 'does not parse' : 'is of a version this build does not read'}, kept as ${path.basename(kept)}; starting it empty`);
  } catch (error) {
    log('warn', area, `${file} could not be read and could not be kept aside (${errorText(error)}); starting it empty`);
  }
}

/** `file`'s object where it is of `version`; null where it is not there, cannot be read, or was kept aside, each but the first said in the log under `area`. */
export async function readVersioned(file: string, version: number, area: string): Promise<Record<string, unknown> | null> {
  let text: string;
  try {
    text = await fs.readFile(file, 'utf8');
  } catch (error) {
    const failure = fsFailure(error);
    if (failure) log('warn', area, `${file} unreadable: ${failure}`);
    return null;
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    await keepAside(file, text, 'corrupt', area);
    return null;
  }
  if (!isObject(json) || json.version !== version) {
    await keepAside(file, text, isObject(json) && json.version !== undefined ? 'unread' : 'corrupt', area);
    return null;
  }
  return json;
}
