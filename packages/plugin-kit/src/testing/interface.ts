import type { HandedRecord, HeldLink, KnownLink, PluginManifest, PrintedLink, StandingTone } from '../contract.js';
import type { NextRun } from '../run.js';

// What `@ortho-code/claude-ui-plugin-kit/testing` promises a plugin's tests; the app implements it, by the code it reads, runs and draws a plugin with.

/** A needs-you category of the plugin, placed among the app's. */
export interface ReadCategory {
  id: string;
  label: string;
  order: number;
  enabled: boolean;
}

/** A needs-you type of the plugin, as the app checked it: the kind of link it fires for, the query a link starts to match, the one it matched before, and the roles it is for, each null for none given. */
export interface ReadType {
  id: string;
  label: string;
  category: string;
  enabled: boolean;
  of: string | null;
  when: string | null;
  from: string | null;
  roles: string[] | null;
  /** What a reason's line says changed; null for its label. */
  says: string | null;
}

/** A section of a view: its query and its order; `counts` where a panel showing the view counts its rows. */
export interface ReadViewSection {
  id: string;
  name: string;
  query: string;
  sort: string;
  counts?: boolean;
}

/** A view of the plugin, as the app would offer it, by its id with the plugin's name before it: laid out in `sections`, or else by `groupBy` and `sort`. */
export interface ReadView {
  id: string;
  name: string;
  query: string;
  groupBy?: string;
  sort?: string;
  sections?: readonly ReadViewSection[];
}

/** A plugin as the app reads it: its checked manifest, its needs-you categories and types placed among the app's, its views, and what the app would log about any of them, its mistakes apart from its notes. */
export interface PluginRead {
  /** Its name, `<vendor>/<name>`, from its folder and its vendor's. */
  name: string;
  /** Its folder. */
  dir: string;
  /** Null for a `plugin.json` the app refuses. */
  manifest: PluginManifest | null;
  categories: ReadCategory[];
  types: ReadType[];
  views: ReadView[];
  /** What keeps a part of the plugin from being used: the manifest whole, a needs-you type, or a view. */
  problems: string[];
  /** What is noted and otherwise ignored, such as a field this build does not read. */
  notes: string[];
}

/** How the window draws a link: its tone, its words, and whom it waits on. */
export interface Drawn {
  tone: StandingTone;
  words: string | null;
  waitsOn: string | null;
}

/** What a run of a plugin is handed: each session's records, the links a panel's row held a session to, and its options as the settings would give them. */
export interface RunInput {
  sessions: Record<string, HandedRecord[]>;
  held?: Record<string, HeldLink[]>;
  options?: Record<string, unknown>;
  /** The plugins it requires, as read, whose kinds it adds links to. */
  requires?: readonly PluginRead[];
  /** Its data folder, kept between runs; a new one for each run without. */
  data?: string;
  /** More variables for the script, such as a stand-in for a program it runs. */
  env?: Record<string, string>;
}

/** A link as the app keeps it from a run: what the run printed, each field it left out at its default. */
export type KeptLink = Required<PrintedLink>;

/** What the app keeps of a run: the links it printed by session, what it knows of them, why it cannot tell, and when it runs next; or why the app refuses the whole output. */
export type RunResult = { links: Record<string, KeptLink[]>; known: Record<string, Record<string, KnownLink | null>>; problem: string | null; next: NextRun } | { refused: string };

/** A run as `runPlugin` gives it: what the app keeps of it, and the lines the app's log gets of what it wrote on stderr. */
export type PluginRun = RunResult & { log: string[] };

export interface PluginTesting {
  /**
   * The plugin in `dir`, read as the app reads it: its `plugin.json` checked, the needs-you categories it lists placed among the app's, and the needs-you types it lists checked against its own kinds, their roles and those categories.
   * Its views' queries and `hides` read its own session fields and marks, and those of `beside`, other plugins read here that are in force with it, as the app reads them with every plugin in force.
   */
  readPlugin: (dir: string, beside?: readonly PluginRead[]) => Promise<PluginRead>;
  /** How the window colours a link of the plugin's `kind`, which the plugin knows as `known`, for a session whose role on it is `role`: by the kind's declared rules, the plugin's own needs-you types and the app's saying whose turn a state is. */
  drawnAs: (plugin: PluginRead, kind: string, known: KnownLink | undefined, role: string | null) => Drawn;
  /**
   * Run the plugin's script once, as the app runs it, handed `input` as a full run, and what it prints checked by the app's own rules against the kinds it declares and adds to.
   * The script is the one its manifest names, or the TypeScript of the same name beside it where there is one, bundled with what it imports.
   */
  runPlugin: (plugin: PluginRead, input: RunInput) => PluginRun;
}
