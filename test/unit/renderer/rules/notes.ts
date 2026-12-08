import { indexPluginLinks } from '../../../../src/renderer/links/plugin-index';
import type { StateNote } from '../../../../src/renderer/rules/sectioned-view';
import { stateNotes } from '../../../../src/renderer/state/query-facts';
import type { PluginLinks } from '../../../../src/shared/plugins/stored-link';
import { bundledNeedsYou } from '../../../renderer/support/needs-you';

/** What the github plugin says while asking is switched off, which a section reading what GitHub says shows as its note. */
export const ASK_OFF = 'Asking GitHub is switched off in Settings › Plugins';

/** A section's notes as the window gives them, from what the plugins told (`reports`). */
export const notesOf = (reports: readonly PluginLinks[]): StateNote => stateNotes({ settings: null, needsYouTypes: bundledNeedsYou(), pluginLinks: indexPluginLinks(reports) });
