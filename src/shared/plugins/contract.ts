import type { IconName } from '../helpers/icons';

/**
 * The plugin contract, version 1: what a plugin's `plugin.json` says, what a run of its script is handed, and what the run prints.
 * The one file of the app a plugin's own code may import.
 * Each object's fields are named once, in the lists below, which the checks read them through and the contract's document is held to.
 */

/** The `version` of a manifest, a records file and a links output that this build reads and writes. */
export const PLUGIN_VERSION = 1;

/** The variable naming the file a run is handed its records in (`RecordsFile`). */
export const PLUGIN_RECORDS_VARIABLE = 'CLAUDE_UI_RECORDS';

/** The variable naming the folder a plugin keeps what it needs between runs in: the app makes it and never writes into it. */
export const PLUGIN_DATA_VARIABLE = 'CLAUDE_UI_PLUGIN_DATA';

export const MANIFEST_FIELDS = ['version', 'title', 'links'] as const;
export const LINKS_FIELDS = ['kinds', 'records', 'run', 'interval'] as const;
export const KIND_FIELDS = ['id', 'icon', 'one', 'many', 'how', 'menu', 'has', 'pill', 'inTooltip', 'settles'] as const;
export const PILL_FIELDS = ['words', 'tooltip'] as const;
export const FILTER_FIELDS = ['record', 'tool', 'contains', 'results'] as const;
export const OUTPUT_FIELDS = ['version', 'sessions'] as const;
export const LINK_FIELDS = ['kind', 'key', 'label', 'details', 'muted', 'opens', 'role', 'settled'] as const;
export const OPENS_FIELDS = ['url', 'editor', 'file', 'line'] as const;
export const EDITOR_FIELDS = ['source', 'at', 'title', 'seq'] as const;

/** A record a plugin asks core for: a Claude Code record by its `type`, or a call of a tool, its input holding `contains` where given, with its result where `results` asks. */
export type RecordFilter = { record: string } | { tool: string; contains?: string; results?: boolean };

/**
 * A plugin's `plugin.json` as this build reads it once checked: what the plugin adds, each part a field of its own, so later parts join `links` without a new version.
 * A field this build does not read is a note, not a mistake, as in a panel type's manifest.
 */
export interface PluginManifest {
  /** The folder's name, which `plugins` in the settings switches it by. */
  name: string;
  title: string;
  links: LinksPart | null;
}

/** The kinds of link a plugin adds, and the one script that prints their links. */
export interface LinksPart {
  /** One or more; a link printed names its kind where there are several. */
  kinds: KindManifest[];
  /** Empty for a plugin that reads no transcript: every run of it is handed every session, and its output replaces all its links. */
  records: RecordFilter[];
  /** The script, relative to the plugin's folder and inside it. */
  run: string;
  /** How often it runs again on its own, in ms; null for only when its records change. */
  interval: number | null;
}

/** What the window draws a kind by, and what `has:` says of it. */
export interface KindManifest {
  id: string;
  icon: IconName;
  one: string;
  many: string;
  how: string;
  menu: string;
  /** Its `has:` value's words in the query's help; null where `has:` does not name it. */
  has: string | null;
  pill: { words: string; tooltip: string } | null;
  inTooltip: boolean;
  /** Where Ready to finish asks every link of it to be settled, in the help's words; null where its links neither settle a session nor hold one back. */
  settles: string | null;
}

/** What a run is handed in `CLAUDE_UI_RECORDS`. */
export interface RecordsFile {
  version: typeof PLUGIN_VERSION;
  /** Every session, as on a first run or a changed plugin; otherwise only those whose records changed since its last good run. */
  full: boolean;
  sessions: Record<string, HandedRecord[]>;
}

/**
 * One record as a run is handed it, in transcript order.
 * A tool call's `result` is there only where its filter asks for results: whether its `tool_result` is an error, the answering record's `toolUseResult` and that record's time, or null where there is none to go by, as before it comes or where the record answering it holds several results, since its one `toolUseResult` cannot say which it describes.
 * Each `at` is a record's `timestamp` (ISO), or '' where it has none.
 */
export type HandedRecord =
  | { kind: 'record'; record: Record<string, unknown> }
  | { kind: 'tool'; tool: string; id: string; at: string; input: unknown; result?: { error: boolean; value: unknown; at: string } | null };

/** Where a press on a link goes: a page, in the browser or, with `editor`, in the Editor with the page as the way out; or a file, opened in the Editor. */
export type PrintedOpens = { url: string; editor?: { source: string; at: string; title: string; seq: number | null } } | { file: string; line?: number };

/** What a run prints on stdout: each session's links, by its id. */
export interface LinksOutput {
  version: typeof PLUGIN_VERSION;
  sessions: Record<string, PrintedLink[]>;
}

/** One link as a run prints it, in its session's list of `LinksOutput`. */
export interface PrintedLink {
  /** Needed where the plugin adds several kinds. */
  kind?: string;
  key: string;
  label: string;
  details?: string[];
  muted?: boolean;
  opens: PrintedOpens;
  role?: string | null;
  settled?: boolean | null;
}
