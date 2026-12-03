import { bundledFiles } from './bundled';
import { registerAppKinds } from '../../../src/kinds';
import { coreFields } from '../../../src/shared/query/fields';
import { viewsOf, type ViewDef } from '../../../src/shared/views/view';
import { bundledNeedsYou } from './needs-you';

// The checks' own process reads the views as main does, so it is given the kinds of link as main's start-up gives them.
registerAppKinds();

/**
 * The views the app ships, read from `bundled/views/` as main reads them, by the same check (`viewsOf`), their queries by the fields of the needs-you types the app ships, so the checks see the real ones rather than a copy kept in step by hand.
 * Read here, on the side of the checks, since the stand-in for main runs in the page and has no files.
 */
export function bundledViews(): ViewDef[] {
  const { views, problems } = viewsOf(bundledFiles('views'), coreFields(bundledNeedsYou()));
  if (problems.length > 0) throw new Error(problems.join('\n'));
  return views;
}

/** The view the app ships with `id`. */
export function bundledView(id: string): ViewDef {
  const found = bundledViews().find((view) => view.id === id);
  if (found === undefined) throw new Error(`no bundled view has the id "${id}"`);
  return found;
}
