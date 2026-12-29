
/**
 * The plugin contract: what a plugin's `plugin.json` says, what a run of its script is handed, and what the run prints.
 * The app imports it from here too, by the kit's package name, so there is one contract.
 * Each object's fields are named once, in the lists below, which the checks read them through and the contract's document is held to.
 */

/** The `format` of a manifest that this build reads: the shape of the file, where its `version` is the plugin's own. */
export const MANIFEST_FORMAT = 1;

/** The `format` of what a links script is handed and of what it prints, that this build writes and reads. */
export const LINKS_FORMAT = 1;

/** The major version of the window API a plugin's window code is written against that this build has: a change that would break code written against it comes as another major. */
export const WINDOW_API = 1;

/** The minor of `WINDOW_API` this build has: each addition to the API raises it, so a plugin naming a minor this build lacks is refused rather than failing on a call it does not find. */
export const WINDOW_API_MINOR = 0;

/** The variable naming the file a run is handed its records in (`RecordsFile`). */
export const PLUGIN_RECORDS_VARIABLE = 'CLAUDE_UI_RECORDS';

/** The variable naming the folder a plugin keeps what it needs between runs in: the app makes it and never writes into it. */
export const PLUGIN_DATA_VARIABLE = 'CLAUDE_UI_PLUGIN_DATA';

export const MANIFEST_FIELDS = ['format', 'version', 'title', 'description', 'author', 'requires', 'recommends', 'links', 'needsYou', 'panels', 'views', 'options', 'window', 'opens', 'main', 'tokens', 'sessionFields', 'sorts', 'marks', 'holds', 'groupings', 'nestings'] as const;
export const SESSION_FIELD_FIELDS = ['id', 'kind', 'words', 'from', 'search', 'pill', 'icon'] as const;
export const SESSION_SORT_FIELDS = ['id', 'words', 'by', 'within'] as const;
export const SESSION_GROUPING_FIELDS = ['id', 'words', 'of', 'groups'] as const;
export const SESSION_NESTING_FIELDS = ['id', 'words', 'head', 'under', 'headName'] as const;
export const WINDOW_FIELDS = ['entry', 'styles', 'api', 'start'] as const;
export const MANIFEST_OPENS_FIELDS = ['file', 'page'] as const;
export const MAIN_FIELDS = ['entry'] as const;
export const LINKS_FIELDS = ['kinds', 'adds', 'records', 'run', 'interval', 'focus'] as const;
export const KIND_FIELDS = ['id', 'icon', 'one', 'many', 'how', 'menu', 'has', 'pill', 'inTooltip', 'settles', 'words', 'roles', 'fields', 'standing', 'waitsOn', 'page'] as const;
export const PAGE_FIELDS = ['scripts', 'styles', 'fonts'] as const;
export const RULE_FIELDS = ['when', 'words', 'counted', 'tone', 'type'] as const;
export const DETAIL_FIELDS = ['text', 'at', 'standing'] as const;
export const PILL_FIELDS = ['words', 'tooltip'] as const;
export const ROLE_FIELDS = ['value', 'words'] as const;
export const FIELD_FIELDS = ['name', 'words', 'values'] as const;
export const VALUE_FIELDS = ['value', 'words', 'tokens'] as const;
export const FILTER_FIELDS = ['record', 'tool', 'contains', 'results'] as const;
export const OUTPUT_FIELDS = ['format', 'sessions', 'known', 'problem'] as const;
export const KNOWN_FIELDS = ['label', 'details', 'role', 'settled', 'names', 'facts', 'untold'] as const;
export const TOKENS_FIELDS = ['value', 'tokens'] as const;
export const LINK_FIELDS = ['kind', 'key', 'label', 'details', 'muted', 'opens', 'role', 'settled'] as const;
export const OPENS_FIELDS = ['url', 'page', 'file', 'line'] as const;
export const OPENS_PAGE_FIELDS = ['source', 'at', 'title', 'seq'] as const;

/** A record a plugin asks core for: a Claude Code record by its `type`, holding `contains` where given, or a call of a tool, its input holding `contains` where given, with its result where `results` asks. */
export type RecordFilter = { record: string; contains?: string } | { tool: string; contains?: string; results?: boolean };

/**
 * A plugin's `plugin.json` as this build reads it once checked: what the plugin adds, each part a field of its own, so later parts join `links` without a new format.
 * A field this build does not read is a note, not a mistake, as in a panel type's manifest.
 */
export interface PluginManifest {
  /** The folder's name, which `plugins` in the settings switches it by. */
  name: string;
  /** The plugin's own version, three numbers and what may follow them, such as `1.4.0`. */
  version: string;
  title: string;
  /** What the plugin does, in its own words; null where left out. */
  description: string | null;
  /** Who made it; null where left out. */
  author: string | null;
  /** The plugins it needs, by name: it is in force only while each of them is, and may add links to their kinds. */
  requires: string[];
  /** The plugins it works with while they are in force, by name, whose window code's answer it reads with `app.recommended`; it is in force without them. */
  recommends: string[];
  links: LinksPart | null;
  /** Its needs-you type files, each a path inside its folder; none where left out. */
  needsYou: string[];
  /** Its panel types, each the path of a folder inside its folder holding a `panel.json`, `.` for its own folder; none where left out. */
  panels: string[];
  /** Its view files, each a path inside its folder; none where left out. */
  views: string[];
  /** Its own settings, set in `plugins` in the settings by its name and handed to its script as `CLAUDE_UI_OPTION_<NAME>`, declared as a panel type's options are; none where left out. */
  options: OptionDecl[];
  /** Its window code; null for a plugin with none. */
  window: WindowPart | null;
  /** What its window code opens when it is pressed anywhere; null for nothing. */
  opens: OpensPart | null;
  /** Its main-side code, which its window code calls; null for a plugin with none. */
  main: MainPart | null;
  /** The tokens its window code's stylesheets draw with beside the app's, by their short names, each a CSS value; set on the window's root as `--<vendor>--<plugin>--<name>` while its code is loaded. */
  tokens: Record<string, string>;
  /** Its fields of the query over its part beside each session; none where left out. */
  sessionFields: SessionFieldManifest[];
  /** Its orders of sessions over those fields, which a view's section names by full name (decision 0392); none where left out. */
  sorts: SessionSortManifest[];
  /** The ids of the marks its window code draws on a session, which a section's `hides` names by full name; none where left out. */
  marks: string[];
  /** Where in its part beside each session the hold on the session's needs-you reasons is, a JSON Pointer (decision 0391); null for none. */
  holds: string | null;
  /** Its groupings of sessions, a level of headings between a project and its sessions, over its own data and its parts; none where left out. */
  groupings: SessionGroupingManifest[];
  /** Its nestings of sessions, sessions drawn under a head, over its parts; none where left out. */
  nestings: SessionNestingManifest[];
}

/** A nesting of sessions a plugin declares, as its manifest gives it: where a head's part says it is one, where a session's part names its head, and the word for a head. */
export interface SessionNestingManifest {
  /** Its own id in the plugin; its full name, `<vendor>/<name>/<id>`, is what the setting `nesting` names. */
  id: string;
  words: string;
  head: string;
  under: string;
  headName: string;
}

/** A grouping of sessions a plugin declares, as its manifest gives it: where its groups are in its own data, and where each session's group is in its part. */
export interface SessionGroupingManifest {
  /** Its own id in the plugin; its full name, `<vendor>/<name>/<id>`, is what the setting `grouping` and a query name. */
  id: string;
  words: string;
  of: string;
  groups: string;
}

/** A plugin's main-side code: a module inside its folder, run on the app's own Node in a worker thread of its own, exporting `activate(host)`. */
export interface MainPart {
  entry: string;
}

/** A plugin's window code: an ES module the window loads, exporting `activate(app)`, the stylesheets loaded with it, each a path inside its folder, and the window API it is written against. */
export interface WindowPart {
  entry: string;
  styles: string[];
  /** The major of the window API it names, which the manifest gives as a whole number or as text such as "1.0", its minor no newer than this build's. */
  api: typeof WINDOW_API;
  /** Whether the main window loads it as it starts, and whenever it comes into force, beside the moments it is first needed. */
  start: boolean;
}

/** What a plugin's window code opens: files whose name matches one of `file`, globs such as `*.txt`, and a link's page where `page`. */
export interface OpensPart {
  file: string[];
  page: boolean;
}

/** The kinds of link a plugin declares, the kinds of the plugins it requires that it adds links to, and the one script that prints its links. */
export interface LinksPart {
  /** Its own kinds; a link printed names its kind where it prints several. */
  kinds: KindManifest[];
  /** The ids of kinds a plugin it requires declares, which its script prints links of too. */
  adds: string[];
  /** Empty for a plugin that reads no transcript: every run of it is handed every session, and its output replaces all its links. */
  records: RecordFilter[];
  /** The script, relative to the plugin's folder and inside it; null for a plugin that only declares kinds, whose links others print. */
  run: string | null;
  /** How often it runs again on its own, in ms; null for only when its records change. */
  interval: number | null;
  /** How long after its last good run an app window gaining focus runs it again, in ms; null for never on focus. */
  focus: number | null;
}

/** What a session field asks of the session's part: `is` and `has` add a value of the app's field of that name; `moment` is a field of its own, `<full name>:`, read as `active:` is. */
export const SESSION_FIELD_KINDS = ['is', 'has', 'moment'] as const;

/** A field of the query a plugin declares over its part beside each session, as its manifest gives it. */
export interface SessionFieldManifest {
  /** Its own id in the plugin; its full name, `<vendor>/<name>/<id>`, is what a query names. */
  id: string;
  kind: (typeof SESSION_FIELD_KINDS)[number];
  /** What it asks, in the query's help. */
  words: string;
  /** Where in the part it reads, a JSON Pointer, `""` for the whole part. */
  from: string;
  /** Whether free words search the text there. */
  search: boolean;
  pill: { words: string; tooltip: string } | null;
  /** Its pill's icon, by name from the app's set. */
  icon: string;
}

/** An order of sessions a plugin declares, as its manifest gives it: by one of its `moment` session fields, those its `within` field (`is` or `has`) holds of first. */
export interface SessionSortManifest {
  /** Its own id in the plugin; its full name, `<vendor>/<name>/<id>`, is what a section's `sort` names. */
  id: string;
  /** What it orders by, in a view's card. */
  words: string;
  /** The id of the session field of kind `moment` it sorts by, the soonest first. */
  by: string;
  /** The id of the session field of kind `is` or `has` whose sessions come first; null for none. */
  within: string | null;
}

/** What the window draws a kind by, and what `has:` says of it. */
export interface KindManifest {
  id: string;
  icon: string;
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
  /** Whether free words search its links' labels and names. */
  words: boolean;
  /** The roles a session can have on one of its links; any at all gives the kind a field of its id, `<id>:`, that takes a role, a key or a name. */
  roles: KindRole[];
  /** Its fields over what is known of each link, `<id>.<name>:`. */
  fields: KindField[];
  /** What colours a link of it, strongest first: the first rule holding of the link that is yours to act on, else the first holding at all; empty for a kind whose mark is the count alone. */
  standing: StandingRule[];
  /** Who a link waits on, by the session's role on it, where the strongest rule holding of it is someone else's to act on. */
  waitsOn: Record<string, string>;
  /** What a page a link of it opens (`opens.page`) may load from beyond its own folder; none where left out. */
  page: KindPage;
}

/** The hosts a page may load from, each an https origin or a path under one, such as `https://unpkg.com` or `https://cdn.jsdelivr.net/npm/`: its scripts, its stylesheets and its fonts. */
export interface KindPage {
  scripts: string[];
  styles: string[];
  fonts: string[];
}

/** The ink a link takes: a tone, or `again`, the look of the needs-you type whose rule it is. */
export const STANDING_TONES = ['danger', 'attention', 'positive', 'again', 'normal', 'muted'] as const;
export type StandingTone = (typeof STANDING_TONES)[number];

/** One state a link can be in, as its kind's standing reads it. */
export interface StandingRule {
  /** A query over the kind's own fields, read of the one link. */
  when: string;
  /** What a list says of the link in this state. */
  words: string;
  /** How a mark's tooltip counts links in it, after their number, such as `with failing checks`; null where it does not count them. */
  counted: string | null;
  tone: StandingTone;
  /** The needs-you type that makes the state yours to act on, by its roles; null for a state no one is marked for. */
  type: string | null;
}

/** A role a session can have on a link, and what it means in the query's help. */
export interface KindRole {
  value: string;
  words: string;
}

/** A field of a kind, read per link from what its plugin last printed of it (`KnownLink.facts`). */
export interface KindField {
  name: string;
  words: string;
  values: FieldValueManifest[];
}

/** One value a kind's field takes; with `tokens`, a link printed with it says what tells one time it holds from the next. */
export interface FieldValueManifest {
  value: string;
  words: string;
  tokens: boolean;
}

/** What a run is handed in `CLAUDE_UI_RECORDS`. */
export interface RecordsFile {
  format: typeof LINKS_FORMAT;
  /** Every session, as on a first run or a changed plugin; otherwise only those whose records changed since its last good run. */
  full: boolean;
  sessions: Record<string, HandedRecord[]>;
  /** Of the sessions handed, those held to links of its kinds, the ones it declares and the ones it adds to, by a panel's row that started them; only sessions with one. */
  held: Record<string, HeldLink[]>;
}

/** A link a session is held to by the row that started it, whatever its transcript says: the plugins of its kind print it among the session's links. */
export interface HeldLink {
  kind: string;
  url: string;
}

/**
 * One record as a run is handed it, in transcript order.
 * A tool call's `result` is there only where its filter asks for results: whether its `tool_result` is an error, the answering record's `toolUseResult` and that record's time, or null where there is none to go by, as before it comes or where the record answering it holds several results, since its one `toolUseResult` cannot say which it describes.
 * Each `at` is a record's `timestamp` (ISO), or '' where it has none.
 */
export type HandedRecord =
  | { kind: 'record'; record: Record<string, unknown> }
  | { kind: 'tool'; tool: string; id: string; at: string; input: unknown; result?: { error: boolean; value: unknown; at: string } | null };

/** Where a press on a link goes: a page, in the browser or, with `page`, in the Editor with the browser as the way out; or a file, opened in the Editor. */
export type PrintedOpens = { url: string; page?: { source: string; at: string; title: string; seq: number | null } } | { file: string; line?: number };

/** What a run prints on stdout: each session's links, by its id; what is known of its links by kind and key, whichever sessions link them; and why it could not tell. */
export interface LinksOutput {
  format: typeof LINKS_FORMAT;
  sessions: Record<string, PrintedLink[]>;
  known?: Record<string, Record<string, KnownLink | null>>;
  /** Why what it knows of its links cannot be told now, such as a service it could not ask; null or left out for nothing. */
  problem?: string | null;
}

/**
 * A line under a link in a list, as what is known of it says it: a text; a text with a moment the app writes after it in the person's language; or where the app puts what the kind's standing says of the link, with the moment after it where given, and who it waits on.
 */
export type DetailLine = string | { text: string; at: string } | { standing: true; at?: string };

/** One value of a field as a link is known to hold it, with its tokens where the value takes them; null tokens where the plugin cannot say them. */
export type FactValue = string | { value: string; tokens: string[] | null };

/**
 * What is known of one link, by its kind and key, for every session linking it: each field given overrides what the session's link says.
 * `facts` gives each field's values the link holds, `untold` the values it cannot tell whether it holds now.
 */
export interface KnownLink {
  label?: string;
  details?: DetailLine[];
  role?: string | null;
  settled?: boolean | null;
  /** Other texts `<kind>:` and free words find it by, such as a PR's number. */
  names?: string[];
  facts?: Record<string, FactValue[]>;
  untold?: Record<string, string[]>;
}

/** One link as a run prints it, in its session's list of `LinksOutput`. */
export interface PrintedLink {
  /** Needed where the plugin prints several kinds. */
  kind?: string;
  key: string;
  label: string;
  details?: string[];
  muted?: boolean;
  opens: PrintedOpens;
  role?: string | null;
  settled?: boolean | null;
}

/** An option a plugin, or a panel type, declares: its name, its kind, and what a value of it may be. */
export interface OptionDecl {
  name: string;
  /** `duration` is a whole number and a unit, `30s`, `5m` or `1h`; `choice` is one of `values`; `list` is an array of texts, or of objects of `fields`; `on-off` is true or false; `number` is a number. */
  kind: 'text' | 'path' | 'duration' | 'choice' | 'list' | 'on-off' | 'number';
  /**
   * For a `path`: what a relative value resolves against — the config folder, or the panel's context directory — and what it must point at.
   * Declared beside the option so the check is not something the type has to remember.
   */
  against?: 'config' | 'context';
  must?: 'executable' | 'directory';
  /** For a `duration`: the shortest it may be, in ms. */
  atLeast?: number;
  /** For a `duration`: the longest it may be, in ms. */
  atMost?: number;
  /** For a `choice`: the values it may be. */
  values?: readonly string[];
  /** For a `list`: what each item holds, each declared as an option is, an item then an object of them; without, each item is a text. */
  fields?: OptionDecl[];
  /** The value it has while not given, a value of its kind, handed to the script and shown by Settings in its place; required for an `on-off`, whose switch always shows one. */
  default?: unknown;
  /** What Settings calls it, beside its control; its name where left out. */
  words?: string;
}

/** What a type declares about its options. */
export interface OptionsDecl {
  name: string;
  /** What owns the options, in the sentences naming it: `type` where left out, a panel type's; `plugin` for a plugin's. */
  owner?: string;
  options: OptionDecl[];
  /** Groups of option names of which EXACTLY ONE must be given. */
  exactlyOne: string[][];
}
