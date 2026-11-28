import { app } from 'electron';
import * as path from 'node:path';
import { coreFields } from '../../shared/query/fields';
import type { NeedsYouRegistry } from '../../shared/status/needs-you';
import { viewsOf, type ViewDef } from '../../shared/views/view';
import { readJsoncFolder } from '../config/jsonc';
import { log } from '../logs/log';

/** The views the app ships, one JSONC object per file in `bundled/views/` beside `assets/`, read from the packaged app's asar as the needs-you files are. */
export const bundledViewsDir = path.join(app.getAppPath(), 'bundled', 'views');

/**
 * Read the bundled views, checked (`viewsOf`), their queries by the fields of the needs-you categories and types the app ships; what you change of them is `views` in settings.json (main/config/settings.ts).
 * A mistake in one is the app's own bug, which a unit test catches before a build; at runtime it is logged and that file left out, so the rest still show.
 */
export async function readBundledViews(needsYou: NeedsYouRegistry, dir = bundledViewsDir): Promise<ViewDef[]> {
  let read: Awaited<ReturnType<typeof readJsoncFolder>>;
  try {
    read = await readJsoncFolder(dir);
  } catch (error) {
    log('error', 'views', `could not list the bundled views: ${(error as Error).message}`);
    return [];
  }
  const { files, unread } = read;
  const { views, problems } = viewsOf(files, coreFields(needsYou));
  for (const problem of [...unread, ...problems]) log('error', 'views', problem);
  return views;
}
