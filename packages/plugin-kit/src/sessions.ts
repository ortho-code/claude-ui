// What the app tells of a session beside its name and its folder: why it needs you, and its links.

/**
 * How the app last closed, as its log says: it quit, it ended without quitting (a crash, a kill, a shutdown, all alike from in here), or the log cannot say, as for a macOS window opened again from the Dock, where the app never closed.
 * Why a session that was running then needs you.
 */
export type ClosedHow = 'quit' | 'ended' | 'unknown';

/** The link a reason was marked for, by its kind and its key as the session spells it, so a line naming it reads as the session's own links do. */
export interface ReasonLink {
  kind: string;
  key: string;
}

/**
 * One reason a session needs you, as the sessions file gives it: its type, the category that type belongs to, null for a type the app has no category for, and when it was marked; a link's change names its link, `{ kind, key }`, and a session that was running when the app closed how it closed.
 * Claude asking or ready is not here: `status` and `read` say it.
 */
export interface SessionReason {
  type: string;
  category: string | null;
  at: number;
  link?: ReasonLink;
  how?: ClosedHow;
}

/**
 * A link a session has, as the sessions file gives it: its kind and key, its label, where it goes, the session's role on it, whether it is settled, and what its plugin last told of it, by field, each value as told.
 * While its plugin cannot tell, `facts` is empty and `role` and `settled` are what the session's own link says.
 */
export interface SessionLink {
  kind: string;
  key: string;
  label: string;
  opens: { url: string } | { file: string; line: number | null };
  role: string | null;
  settled: boolean | null;
  facts: Record<string, string[]>;
}
