import type { Note } from '../headers';

/**
 * WHAT IS WRONG WITH EACH PLUGIN'S WINDOW CODE, said on the line under the window: what the app says of it, and what the plugin says of its own, a line each, each in place of the last one.
 */

interface Problems {
  app?: Note;
  own?: string;
}

const problems = new Map<string, Problems>();
let heard: () => void = () => undefined;

/** The plugins' problems as the line under the window says them. */
export const pluginProblemsNow = (): Note[] => [...problems.values()].flatMap(({ app, own }) => [app, own].filter((note) => note !== undefined));

/** What the app says of plugin `name`, in words; null for nothing. */
export function saidOf(name: string): string | null {
  const said = problems.get(name)?.app;
  return said === undefined ? null : typeof said === 'string' ? said : said.text;
}

/** Who redraws the line under the window when a plugin's problems change; the tree. */
export function onPluginProblems(redraw: () => void): void {
  heard = redraw;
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

/** Take back everything said of plugin `name`. */
export function unsay(name: string): void {
  if (problems.delete(name)) heard();
}
