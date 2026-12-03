import { PR } from '../../../../src/kinds/github/kind';
import { prStatusNote } from '../../../../src/kinds/github/window';
import { NO_PLUGIN_LINKS } from '../../../../src/renderer/links/plugin-reading';
import type { ReadingView } from '../../../../src/renderer/links/reading';
import type { StateNote } from '../../../../src/renderer/rules/sectioned-view';
import type { PrStatusRead } from '../../../../src/shared/types';
import { bundledNeedsYou } from '../../../renderer/support/needs-you';

/** What the window's store holds of GitHub: its answer, and PR status on or off in the settings, on while the settings are not read. */
export function githubView(prStatusOn: boolean, prStatus: PrStatusRead = { statuses: {}, problem: null }): ReadingView {
  return { prStatus, prNames: new Map(), settings: prStatusOn ? null : ({ prStatus: { value: false } } as unknown as ReadingView['settings']), needsYouTypes: bundledNeedsYou(), pluginLinks: NO_PLUGIN_LINKS };
}

/** A section's notes as the window gives them, GitHub's alone, from `view`. */
export const githubNotes =
  (view: ReadingView): StateNote =>
  (kind, offered) =>
    kind === PR ? prStatusNote(offered, view) : null;
