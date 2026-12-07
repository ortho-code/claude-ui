import type { PanelView } from '../contract';
import type { SessionPr } from '../../../shared/types';
import type { HeldLink } from '../../../shared/plugins/contract';
import type { Tone } from '../../ui/tone';

/**
 * The shape of the list document a `list` type's script prints on stdout, as the app reads it once checked (list-doc.ts): its fields, named once, and what each object holds.
 */

/**
 * The fields of each object in a list document: the ONE place they are named (see fields.ts), which `docs/panel-types.md` is held to by a test.
 */
export const LIST_FIELDS = {
  document: ['version', 'badge', 'views', 'compact', 'separator', 'buttons', 'sections', 'notes'],
  view: ['id', 'label', 'icon'],
  section: ['title', 'shut', 'tooltip', 'empty', 'items'],
  item: ['key', 'session', 'lead', 'leadTone', 'text', 'cut', 'trail', 'tooltip', 'detail', 'separator', 'press', 'tone', 'actions', 'children', 'shut'],
  part: ['text', 'press', 'tooltip', 'tone'],
  action: ['label'],
  verb: ['session', 'open-session', 'open-url', 'copy'],
  session: ['prompt', 'name', 'pr', 'link'],
  link: ['kind', 'url'],
  copy: ['text', 'confirm'],
  live: ['session', 'field', 'else'],
} as const;

/** What of a session a live value can name: its name, as every surface calls it; another joins when a type asks for one. */
export const LIVE_FIELDS = ['title'] as const;
export type LiveField = (typeof LIVE_FIELDS)[number];

/** How many of a row's actions show as buttons when the list does not say: the first, the rest behind the row's menu. */
export const DEFAULT_BUTTONS = 1;

/** Where a row's text too long for its line is cut short: at its end, or at its start, keeping its end in view. */
export const CUTS = ['end', 'start'] as const;
export type Cut = (typeof CUTS)[number];

/**
 * What a press asks the app to do: one vocabulary for an action's button and for a press on a row or a part (decided 2026-10-30), each a description the app carries out.
 * `session` starts a claude session with a prompt, in the project and group the user picks in the app's own dialog; `open-session` goes to a session the app has; `open-url` opens an http or https link in the browser; `copy` puts a text on the clipboard, saying so in the type's words or the app's.
 */
export type Verb =
  | {
      verb: 'session';
      prompt: string;
      /** The session's name (`--name`); the app's own new-session label without one. */
      name: string | null;
      /** The PR the session is about, from a GitHub pull request page; null for none. */
      pr: SessionPr | null;
      /** A link of a plugin's kind the session is held to; null for none. */
      link: HeldLink | null;
    }
  | { verb: 'open-session'; id: string }
  | { verb: 'open-url'; url: string }
  | { verb: 'copy'; text: string; /** What the toast says once it is copied; the app's own words without one. */ confirm: string | null };

/**
 * A piece of a row's text that the app fills in from a session it has and keeps current between runs, without running the script (decided 2026-10-31).
 * An object rather than a marker inside a string, so no text a script passes on, such as a PR's title, is ever read as one.
 */
export interface LiveValue {
  /** The session's full id. */
  session: string;
  field: LiveField;
  /** What it says when the app has no session of that id; the app's own word without one. */
  else: string | null;
}

/** A text a row draws: a string, or its pieces in order, each a string or a live value. */
export type RowText = string | (string | LiveValue)[];

/** A row's action: a label and the verb its press asks for. */
export interface ListAction {
  label: string;
  does: Verb;
}

/** One piece of a line under a row's first: a string the script printed is a part with that text alone. */
export interface DetailPart {
  text: RowText;
  /** What a press on it asks for, rather than what the row's does; null for none, which leaves the press to the row. */
  press: Verb | null;
  /** What hovering it shows, and nothing else: whether a link shows where it goes is the type's to say. */
  tooltip: RowText | null;
  /** Its colour, in the words a row's tone uses. */
  tone: Tone;
}

export interface ListItem {
  /** Unique across the document: what a session started from the row is remembered by. */
  key: string;
  /** The session the row is, by its full id: its status dot shows in place of the mark for the sessions the row started; null for none. */
  session: string | null;
  /** A short mark before the text, in a column of its own, such as a letter for a kind. */
  lead: RowText | null;
  /** The lead's colour, in the words a row's tone uses. */
  leadTone: Tone;
  text: RowText;
  /** Where the text is cut short when it is too long for its line; cut at its start, it keeps to one line. */
  cut: Cut;
  /** A short text at the end of the first line, such as a count, which the text gives way to. */
  trail: RowText | null;
  /** What hovering the row's first line shows, such as all of what the text shortens. */
  tooltip: RowText | null;
  /** The lines under the first, smaller, each its parts in order; empty for none. */
  detail: DetailPart[][];
  /** What goes between the parts of each of its lines: its own, else the list's, else the app's (`DEFAULT_SEPARATOR` in list-doc.ts); not its parent's, so a list says it once for every level. */
  separator: string;
  /** What a press on the row asks for; null for none, which folds its children when it has some. */
  press: Verb | null;
  tone: Tone;
  actions: ListAction[];
  /** The rows under this one, which it folds away and back; empty for a row that holds none. */
  children: ListItem[];
  /** Starts folded; only a row with children can fold, since they are what it folds. */
  shut: boolean;
}

export interface ListSection {
  title: string | null;
  /** Starts folded; only a section with a title can fold, since its title is what stays. */
  shut: boolean;
  /** What hovering its heading shows, such as all of what the title shortens; only a section with a title has a heading to hover. */
  tooltip: string | null;
  /** What an empty section says instead of nothing. */
  empty: string | null;
  items: ListItem[];
}

export interface ListDocument {
  /** The count on the panel's rail icon and in its header; null for none. */
  badge: number | null;
  /** The ways the script can print the list, the first shown until another is picked; a switch only with two or more, and each id is what the script is given as `CLAUDE_UI_VIEW`. */
  views: PanelView[];
  /** One line a row, without the card around each. */
  compact: boolean;
  /** How many of a row's actions show as buttons, the rest behind the row's menu; `DEFAULT_BUTTONS` without one. */
  buttons: number;
  sections: ListSection[];
  /** Sentences for the panel's note line. */
  notes: string[];
}
