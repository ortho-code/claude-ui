import type { Openable } from '../../../shared/opening';
import type { DrawerEntry } from '../contract';
import type { LookKit } from './look';

/**
 * THE WINDOW API, version 0: what a plugin's window module is handed as `activate(app)`, and the shape that module has.
 * Version 0 makes no promise of stability; a plugin reaches the app through these places alone, never its store or its bridge.
 */

/** The session on show, as a plugin reads it. */
export interface SessionOnShow {
  id: string;
  /** The folder it works in. */
  cwd: string;
  /** The root of the repository it is in, or its folder outside one. */
  repoRoot: string;
}

/** A session by its id, as a plugin reads it. */
export interface SessionInfo {
  id: string;
  /** Its name as the app shows it: its title, else its first message, else `New: ` and its folder's name. */
  title: string;
  cwd: string;
  repoRoot: string;
}

/** What a plugin reads of the sessions: read only, each slice told of by a subscription. */
export interface SessionsApi {
  onShow(): SessionOnShow | null;
  byId(id: string): SessionInfo | null;
  /** Call `listener` whenever one of `slices` changes, until the function it answers is called. */
  watch(slices: readonly ('onShow' | 'sessions')[], listener: () => void): () => void;
}

/** Opening what is pressed: anything, by whoever opens it, and what this plugin opens, of the kinds its manifest declares in `opens`. */
export interface OpenApi {
  open(thing: Openable): void;
  register<K extends 'file' | 'page'>(kind: K, opener: (thing: Extract<Openable, { kind: K }>) => void): () => void;
}

/** The drawer over the terminal area, which a plugin may hold an element of its own in, listed on its rail as `entry` says. */
export interface DrawerApi {
  hold(el: HTMLElement, entry: DrawerEntry): () => void;
  show(el: HTMLElement): void;
  hide(el: HTMLElement): void;
  /** The drawer's Full screen button, for the head of what it shows. */
  fullScreenButton(): HTMLButtonElement;
  /** Bring the terminal area the drawer stands in into view. */
  bringIntoView(): void;
}

/** What a plugin's panel of a type of kind `window` is handed as it mounts: the body it draws in, and the options its layout entry gives, checked against what its `panel.json` declares. */
export interface WindowPanelHost {
  el: HTMLElement;
  options: Readonly<Record<string, unknown>>;
}

/** A panel a plugin's window code draws: told when it goes behind another panel or comes back on screen, and when the layout lets go of it. */
export interface MountedWindowPanel {
  setVisible?(visible: boolean): void;
  unmount?(): void;
}

/** A panel type of kind `window` a plugin's window code draws: mounted once per layout entry. */
export interface WindowPanelType {
  mount(host: WindowPanelHost): MountedWindowPanel | undefined;
}

/** Calling the plugin's own main-side code, and hearing what it sends. */
export interface MainApi {
  call(method: string, ...args: unknown[]): Promise<unknown>;
  on(event: string, fn: (...args: unknown[]) => void): () => void;
}

export interface AppApi {
  readonly version: 0;
  readonly plugin: { name: string };
  sessions: SessionsApi;
  open: OpenApi;
  drawer: DrawerApi;
  /**
   * Call the plugin's own main-side code, and hear what it sends; its manifest names it in `main`.
   * A call rejects when that code stops.
   */
  main: MainApi;
  /** Draw the panels of type `name`, the last folder of one of its manifest's `panels`, such as `notes` for `acme/notepad/notes`; only a type whose `panel.json` is of kind `window` has its panels drawn so. */
  panels: { register(name: string, type: WindowPanelType): () => void };
  /** The app's own components, drawn from its tokens: its menus, tooltips, tabs, header buttons and icons, as the app draws with them. */
  look: LookKit;
  /** Say a problem of the plugin's own on the line under the window, named with the plugin. */
  notes: { problem(text: string): void };
  /** What `activate` of plugin `name` answered, for a plugin whose manifest requires it; it throws for any other. */
  required(name: string): unknown;
}

/** A plugin's window module: `activate` is handed the API and answers what it offers the plugins requiring it; `deactivate`, where given, is called as it goes, before the app takes back everything it registered. */
export interface PluginWindowModule {
  activate(app: AppApi): unknown;
  deactivate?(): void;
}
