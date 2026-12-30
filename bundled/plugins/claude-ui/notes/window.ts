import type { AppApi, SessionInfo } from '@ortho-code/claude-ui-plugin-kit/app';

/** The groups' Move to group, which a note goes before in a session's menu. */
const MOVE_TO_GROUP = 'claude-ui/groups/move';

/** What notes offers whoever reads or writes a session's note beside it, such as Set aside…, which holds the note as where a session stands. */
export interface NotesApi {
  /** Session `id`'s note, undefined for none. */
  noteOf(id: string): string | undefined;
  /** Write session `id`'s note, a blank one removing it; settles once it is written. */
  write(id: string, text: string): Promise<void>;
  /** Open session `id`'s note to edit, as its mark and its menu do; nothing for a session the app has not. */
  edit(id: string): Promise<void>;
}

/** How much of a note its mark shows on hover; the whole note is in Edit note…, which a press on the mark opens, and in the row's tooltip. */
const PREVIEW = 400;

/** The text of a session's part, `{ text }`, undefined for none or for a part of another shape. */
const textOf = (part: unknown): string | undefined => (typeof part === 'object' && part !== null && typeof (part as { text?: unknown }).text === 'string' ? (part as { text: string }).text : undefined);

/** Notes' window code, loaded as the window starts, since its mark and its field read a note at the first draw. */
export function activate(app: AppApi): NotesApi {
  const noteOf = (id: string): string | undefined => textOf(app.sessionData.get(id));
  // A blank note deletes the part rather than keeping an empty one, so having a note is having a part, and the mark cannot linger over nothing.
  const write = (id: string, text: string): Promise<void> => app.sessionData.keep(id, text.trim() === '' ? null : { text: text.trim() });
  const editSession = async (session: SessionInfo): Promise<void> => {
    const text = await app.look.promptText({ title: `Note: ${session.title}`, line: 'Shown when you hover the note mark on its row; save it empty to remove it.', value: noteOf(session.id) ?? '', ok: 'Save', multiline: true });
    if (text !== null) await write(session.id, text);
  };
  app.marks.register({
    id: 'note',
    icon: 'note',
    of: (session, { surface }) => {
      const note = noteOf(session.id);
      if (note === undefined) return null;
      // Not on the tab, whose marks say where a session stands, not what you attached to it.
      const mark = surface === 'tab' ? null : { tooltip: note.length > PREVIEW ? `${note.slice(0, PREVIEW)}…` : note, press: () => void editSession(session) };
      return { mark, tooltipLine: `Note: ${note}`, headerLine: note.split('\n')[0] };
    },
  });
  // In the menu of a finished session too: a note stays with a session that is put away; before where the session is filed, the groups' Move to group.
  app.actions.register({ id: 'note', place: 'organise', finished: true, item: (session) => ({ label: noteOf(session.id) === undefined ? 'Add note…' : 'Edit note…', run: () => void editSession(session), before: [MOVE_TO_GROUP] }) });
  return {
    noteOf,
    write,
    edit: async (id) => {
      const session = app.sessions.byId(id);
      if (session) await editSession(session);
    },
  };
}
