import { indexPluginLinks } from '../../../../src/renderer/links/plugin-index';
import type { StateNote } from '../../../../src/renderer/rules/sectioned-view';
import { stateNotes } from '../../../../src/renderer/state/query-facts';
import type { PluginLinks } from '../../../../src/shared/plugins/stored-link';
import { ticketsNeedsYou } from '../../../tickets';

/** What the tickets plugin says while it cannot tell, which a section reading what it tells shows as its note. */
export const CANNOT_TELL = 'The tracker did not answer';

/** A section's notes as the window gives them, from what the plugins told (`reports`). */
export const notesOf = (reports: readonly PluginLinks[]): StateNote => stateNotes({ settings: null, needsYouTypes: ticketsNeedsYou(), pluginLinks: indexPluginLinks(reports) });
