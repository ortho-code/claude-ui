import { viewsDir } from '#app/files';
import { appNeedsYou, jsoncFilesIn } from './bundled';
import { coreFields } from '../../../src/shared/query/fields';
import { viewsOf, type ViewDef } from '../../../src/shared/views/view';

/**
 * The views the app ships, Everything alone, read from `bundled/views/` as main reads them, by the same check (`viewsOf`), their queries by the fields of the needs-you types the app ships, so the checks see the real ones rather than a copy kept in step by hand.
 * Read here, on the side of the checks, since the stand-in for main runs in the page and has no files.
 */
export function bundledViews(): ViewDef[] {
  const { views, problems } = viewsOf(jsoncFilesIn(viewsDir), coreFields(appNeedsYou()));
  if (problems.length > 0) throw new Error(problems.join('\n'));
  return views;
}
