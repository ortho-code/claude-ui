import type { Note } from '../headers';

/**
 * WHAT IS WRONG WITH EACH PLUGIN'S WINDOW CODE, said on the line under the window: what the app says of it, and what the plugin says of its own, a line each, each in place of the last one.
 */

interface Problems {
  app?: Note;
  own?: string;
}

const problems = new Map<string, Problems>();
const followers = new Set<() => void>();
const heard = (): void => followers.forEach((redraw) => redraw());

const wordsOf = (note: Note): string => (typeof note === 'string' ? note : note.text);

/** The plugins' problems as the line under the window says them. */
export const pluginProblemsNow = (): Note[] => [...problems.values()].flatMap(({ app, own }) => [app, own].filter((note) => note !== undefined));

/** What the app says of plugin `name`, in words; null for nothing. */
export function saidOf(name: string): string | null {
  const said = problems.get(name)?.app;
  return said === undefined ? null : wordsOf(said);
}

/** Everything wrong with plugin `name` in words, the app's line on it before its own, as Settings lists it. */
export function problemsOf(name: string): string[] {
  const { app, own } = problems.get(name) ?? {};
  return [app, own].filter((note) => note !== undefined).map(wordsOf);
}

/** Everything wrong with every plugin something is wrong with, by name. */
export const problemsByPlugin = (): Record<string, string[]> => Object.fromEntries([...problems.keys()].map((name) => [name, problemsOf(name)]));

/** Call `redraw` each time a plugin's problems change: the line under the window, and Settings while it is open. */
export function onPluginProblems(redraw: () => void): void {
  followers.add(redraw);
}

/** Say `note` of plugin `name`, the app's word on it. */
export function sayOf(name: string, note: Note): void {
  problems.set(name, { ...problems.get(name), app: note });
  heard();
}

/** Say `text`, plugin `name`'s own problem; null takes the last one back. */
export function sayOwn(name: string, text: string | null): void {
  const { app } = problems.get(name) ?? {};
  if (text === null && problems.get(name)?.own === undefined) return;
  problems.set(name, { ...(app === undefined ? {} : { app }), ...(text === null ? {} : { own: text }) });
  heard();
}

/** Take back `text`, the app's word on plugin `name`, where it still is, the plugin's own problem staying. */
export function takeBack(name: string, text: string): void {
  if (saidOf(name) !== text) return;
  const { own } = problems.get(name) ?? {};
  if (own === undefined) problems.delete(name);
  else problems.set(name, { own });
  heard();
}

/** Take back everything said of plugin `name`. */
export function unsay(name: string): void {
  if (problems.delete(name)) heard();
}
