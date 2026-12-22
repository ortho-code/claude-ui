import { NOTES } from '../../../shared/plugins/notes';
import { guarded } from './guard';
import { offeredBy } from './loader';

/**
 * THE NOTES PLUGIN AS THE APP'S OWN CODE REACHES IT, through what its `activate` answers, where a plugin would through `app.required` (decision 0381).
 * For the panel host's `editNote` and a named session's `note` alone, window API 1, until its next major.
 * Every call goes through the plugin's guard, so a throw of notes' is named with it and costs only the note.
 */

/** What notes offers, as its window code answers it. */
interface NotesApi {
  noteOf(id: string): string | undefined;
  edit(id: string): Promise<void>;
}

const isNotesApi = (value: unknown): value is NotesApi => typeof value === 'object' && value !== null && ['noteOf', 'edit'].every((key) => typeof (value as Record<string, unknown>)[key] === 'function');

/** Notes while it is in force and its code is loaded, null otherwise. */
function notes(): NotesApi | null {
  const offered = offeredBy(NOTES);
  return isNotesApi(offered) ? offered : null;
}

/** Session `id`'s note; undefined for none, or while notes is not in force. */
export const noteOf = (id: string): string | undefined => {
  const api = notes();
  return api === null ? undefined : (guarded(NOTES, 'its note', () => api.noteOf(id)) ?? undefined);
};

/** Open session `id`'s note to edit; nothing while notes is not in force. */
export async function editNote(id: string): Promise<void> {
  const api = notes();
  if (api !== null) await guarded(NOTES, 'its note', () => api.edit(id))?.catch(() => undefined);
}
