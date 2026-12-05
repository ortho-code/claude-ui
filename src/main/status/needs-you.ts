import { app } from 'electron';
import * as path from 'node:path';
import type { NeedsYouRegistry } from '../../shared/status/needs-you';
import { needsYouFromFiles } from '../../shared/status/type-queries';
import { readJsoncFolder } from '../config/jsonc';
import { log } from '../logs/log';

/**
 * The needs-you categories and types the app ships, one JSONC object per file in `bundled/needs-you/` beside `assets/` (docs/architecture/status-cues.md § Status cues).
 * Inside the packaged app's asar, which Node's fs lists and reads there (measured on Electron 43.2.0, 2026-11-06).
 */
export const bundledNeedsYouDir = path.join(app.getAppPath(), 'bundled', 'needs-you');

/**
 * Read the bundled categories and types, checked as files and by their queries (`needsYouFromFiles`); what you change of them is `needsYou` in settings.json (main/config/settings.ts).
 * A mistake in one is the app's own bug, which a unit test catches before a build; at runtime it is logged and that file left out, so the rest still count.
 */
export async function readBundledNeedsYou(dir = bundledNeedsYouDir): Promise<NeedsYouRegistry> {
  let read: Awaited<ReturnType<typeof readJsoncFolder>>;
  try {
    read = await readJsoncFolder(dir);
  } catch (error) {
    log('error', 'needs-you', `could not list the bundled categories and types: ${(error as Error).message}`);
    return { categories: [], types: [] };
  }
  const { files, unread } = read;
  const { registry, problems } = needsYouFromFiles(files);
  for (const problem of [...unread, ...problems]) log('error', 'needs-you', problem);
  return registry;
}
