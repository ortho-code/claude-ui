import type { Locator, Page, PlaywrightTestArgs, PlaywrightTestOptions, PlaywrightWorkerArgs, PlaywrightWorkerOptions, TestType } from '@playwright/test';
import type { PluginRead, RunResult } from '../testing/interface.js';

// What `@ortho-code/claude-ui-plugin-kit/window` promises a plugin's window checks; the app implements it, over its own window checks' stand-in for main.

/** A session as a check lists it. */
export interface CheckSession {
  id: string;
  title: string;
  /** The first prompt sent, which names a session without a title. */
  firstMessage: string;
  /** The model that answered last, by its id; empty for none known. */
  model: string;
  /** When it was last worked on (ISO). */
  lastActivity: string;
  /** The folder it ran in. */
  cwd: string;
  /** Its project: the root of the main checkout, or `cwd` outside a repository. */
  repoRoot: string;
  isRepo: boolean;
  /** The worktree it runs in, by name; empty for none. */
  worktree: string;
}

/** What the app keeps of one panel or group of the layout: its size, whether it is folded, the panel on show, and a session list's view. */
export interface LayoutNode {
  size?: number | `${number}px`;
  folded?: boolean;
  active?: string;
  view?: string;
}

/** A layout file holding `json`, null for no file, and what the app keeps beside it of each panel and group, by id. */
export interface CheckLayout {
  json: unknown;
  nodes?: Record<string, LayoutNode>;
}

/** A settings file holding `json`, by the file's name. */
export interface CheckSettings {
  name: string;
  json: unknown;
}

/** What a plugin's main code runs with in a check, as a script run by `runPlugin` does. */
export interface CheckMain {
  /** Its data folder, kept after the check; a new one for each boot without, taken away after the check. */
  data?: string;
  /** More variables for it, such as a stand-in for a program it runs. */
  env?: Record<string, string>;
}

/** A row of the stand-in list panel: its text, and the id of the session it names. */
export interface CheckRow {
  text: string;
  session?: string;
}

/** What a check boots the window with, each part left out for a first run's: one session, nothing open, the default layout, with `PROJECT` chosen. */
export interface PluginBoot {
  /** The plugins in use, as `readPlugin` read them, in the order main reads them, beside the Editor, the Explorer, the history and the tabs, which are in use unless the check switches one off. */
  plugins?: readonly PluginRead[];
  /** What each plugin's last run printed, by the plugin's name; a plugin left out has not run. */
  runs?: Readonly<Record<string, RunResult>>;
  /** What each plugin's main code runs with, by the plugin's name; a plugin in `plugins` with main code has it run without being named here. */
  mains?: Readonly<Record<string, CheckMain>>;
  /** What the script of each list or command panel of a plugin prints on every run, by the panel type's full name: a list as the object its script prints as JSON, a command's text as it is; the script itself is not run, and a type left out prints nothing yet. */
  printed?: Readonly<Record<string, unknown>>;
  sessions?: CheckSession[];
  /** When each finished session was finished (epoch ms), by session id. */
  finished?: Record<string, number>;
  /** The sessions with a tab open, by id. */
  openSessions?: string[];
  activeSession?: string | null;
  activeProject?: string | null;
  projectOrder?: string[];
  /** What each plugin keeps beside each session, by the plugin's name and then the session's id. */
  sessionData?: Record<string, Record<string, unknown>>;
  /** What each plugin keeps of its own, by the plugin's name. */
  pluginData?: Record<string, unknown>;
  settings?: CheckSettings;
  layout?: CheckLayout;
  /** The plugins the app ships that are switched off, by name. */
  pluginsOff?: string[];
}

export interface PluginApp {
  /** Load the window with `plugins` in use: their kinds, their needs-you categories and types among the app's, their views, their options in Settings, their window and main code, and what `runs` printed as their links. */
  boot: (input: PluginBoot) => Promise<void>;
  /** Tell the window of `plugin`'s next run, as main tells it, with every other plugin's last report beside it. */
  run: (plugin: PluginRead, result: RunResult) => Promise<void>;
  /** What `plugin`, by its name, keeps of its own now (`app.data`), what the check booted with included; undefined for nothing. */
  keptData: (plugin: string) => Promise<unknown>;
  /** What `plugin`, by its name, keeps beside each session now (`app.sessionData`), by the session's id, what the check booted with included. */
  keptSessionData: (plugin: string) => Promise<Record<string, unknown>>;
  /** Every address the window asked to have opened in the browser since the last boot, in order; the app itself opens only an `http` or `https` one. */
  openedLinks: () => Promise<string[]>;
}

/** What a control shows: its fill, its outline and its mark's colour, as computed. */
export interface Look {
  background: string;
  border: string;
  color: string;
}

/** Playwright's `test`, with `app` beside `page`. */
export type CheckTest<App> = TestType<PlaywrightTestArgs & PlaywrightTestOptions & { app: App }, PlaywrightWorkerArgs & PlaywrightWorkerOptions>;

/** Finds every one of a thing in the window. */
type FindAll = (page: Page) => Locator;
/** Finds the things in the window that a person reads the given words on. */
type FindBy = (page: Page, words: string) => Locator;
/** Finds things inside a part of the window. */
type FindIn = (scope: Locator) => Locator;

/** The finders: the window's markup a plugin's checks name, kept in one place. */
export interface Finders {
  /** Every row of the session list. */
  rows: FindAll;
  /** The session list's row whose title holds the words given. */
  row: FindBy;
  /** The mark of a kind of link, by its full name, on the session list's row whose title holds `title`. */
  rowMark: (page: Page, title: string, kind: string) => Locator;
  /** The titles of the rows inside a part of the list, such as one group. */
  titlesIn: FindIn;
  /** The session list's section for the project of exactly this name, and its heading. */
  project: FindBy;
  projectHeading: FindBy;
  /** The session list's section for the group of exactly this name, its heading, and every group heading's name. */
  group: FindBy;
  groupHeading: FindBy;
  groupHeadings: FindAll;
  /** Every tab in the tab bar, the one whose label holds the words given, and the labels: every one, the one holding the words, and those inside a part of the bar. */
  tabs: FindAll;
  tab: FindBy;
  tabLabels: FindAll;
  tabLabel: FindBy;
  tabLabelsIn: FindIn;
  /** The tab bar's rows and its fold. */
  tabBarRows: FindAll;
  tabBarFold: FindAll;
  /** The tab bar's names of projects and of groups: every one, and the one of exactly this name; and the row each heads. */
  tabBarProjects: FindAll;
  tabBarProject: FindBy;
  tabBarProjectRow: FindBy;
  tabBarGroups: FindAll;
  tabBarGroup: FindBy;
  tabBarGroupRow: FindBy;
  /** The item of the open menu that says exactly this. */
  menuItem: FindBy;
  /** The button of the toast up that says exactly this. */
  toastButton: FindBy;
  /** The session list's view menu, which names the view on show. */
  viewMenu: FindAll;
  /** The row of a list panel whose text holds the words given. */
  panelRow: FindBy;
  /** A folded panel's button on its rail, by its label. */
  railItem: (page: Page, label: RegExp) => Locator;
}

export interface WindowChecks extends Finders {
  test: CheckTest<PluginApp>;
  /** The home folder, the project a session is in unless it says otherwise, and a second project. */
  HOME: string;
  PROJECT: string;
  OTHER: string;
  /** A session to list, with whatever the check sets of it. */
  session: (over?: Partial<CheckSession>) => CheckSession;
  /** A layout file to boot with, and what the app keeps beside it; with two sessions, one in each project. */
  withLayout: (json: unknown, nodes?: Record<string, LayoutNode>) => { sessions: CheckSession[]; projectOrder: string[]; layout: CheckLayout };
  settingsFileWith: (name: string, json: unknown) => CheckSettings;
  /** Pick a view, by its name, from the session list's view menu. */
  pickView: (page: Page, name: string) => Promise<void>;
  /** Choose the project of exactly this name in the project switcher, or All. */
  chooseProject: (page: Page, name: string) => Promise<void>;
  /** Open Settings on a section, General unless named, and answer its dialog. */
  openSettings: (page: Page, section?: string) => Promise<Locator>;
  /** Press `target` with the mouse and release it with `between` happening while the button is down. */
  clickAcross: (page: Page, target: Locator, between: () => Promise<unknown>) => Promise<void>;
  /** Let the page use the clipboard, which a check does before the window copies. */
  allowClipboard: (page: Page) => Promise<void>;
  clipboardText: (page: Page) => Promise<string>;
  /** What a control shows, and what a colour token, such as `--failed`, resolves to, as computed. */
  lookOf: (control: Locator) => Promise<Look>;
  token: (page: Page, name: string) => Promise<string>;
  /**
   * A plugin that marks each session it keeps a part `{ "text": … }` beside, for a check to see a mark among a row's own without booting another plugin: `acme/marker`, its mark `acme/marker/mark`, drawn on a row and a panel's row with the text as its tooltip, and `Mark: <text>` as a line of the row's tooltip.
   * Boot it among `plugins`, with its parts in `sessionData` under `acme/marker`.
   */
  markerPlugin: () => Promise<PluginRead>;
  /** A plugin with a list panel, for a check of what a plugin draws on a panel's row or adds to its menu: `acme/list`, its panel type `acme/list/rows`; boot it among `plugins`, with `withList`. */
  listPlugin: () => Promise<PluginRead>;
  /** A layout to boot with that has the panel of `listPlugin` beside the session list and the terminal area, and `rows` as what it prints. */
  withList: (rows: readonly CheckRow[]) => { layout: CheckLayout; printed: Record<string, unknown> };
}
