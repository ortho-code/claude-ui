/**
 * THE `claude-ui` COMMAND, as it asks the running app and is answered: a file each in a folder of the app's own data, named after the request's id.
 */

/** What `claude-ui plugin` can do. */
export type PluginAct = 'list' | 'status' | 'reload' | 'on' | 'off';

/** What the command asks: the act, and the plugin it is for by its full name, null for `list`. */
export interface CommandRequest {
  act: PluginAct;
  plugin: string | null;
}

/** What the app answers: whether it did what was asked, and the lines to print. */
export interface CommandAnswer {
  ok: boolean;
  lines: string[];
}

export const requestFile = (id: string): string => `${id}.request.json`;
export const answerFile = (id: string): string => `${id}.answer.json`;

/** How long the command waits for its answer, after which nobody waits for what it asked. */
export const ANSWER_MS = 10_000;

/** The id of the request in `file`; null for any other file. */
export const requestId = (file: string): string | null => /^([\w-]+)\.request\.json$/.exec(file)?.[1] ?? null;

/** The variable the launcher names the folder of requests and answers to the command in. */
export const REQUESTS_VARIABLE = 'CLAUDE_UI_REQUESTS';

/** What main asks the window for a command: `load` plugin `name` afresh, or as it is, waiting for the load it is on or starting its first, or neither, for what is wrong alone. */
export interface PluginAsk {
  id: number;
  name: string | null;
  load: 'afresh' | 'awaited' | null;
}

/** What the window answers: why the plugin asked about is not loaded, null where it is or none was; and what is wrong with each plugin's window code, a line each, by name. */
export interface PluginAskAnswer {
  problem: string | null;
  problems: Record<string, string[]>;
}
