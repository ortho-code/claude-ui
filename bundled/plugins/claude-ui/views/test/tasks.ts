import path from 'node:path';
import type { DetailLine, FactValue } from '@ortho-code/claude-ui-plugin-kit';
import { readPlugin, type PluginRead, type RunResult } from '@ortho-code/claude-ui-plugin-kit/testing';

/**
 * A stand-in plugin of tasks, `acme/tasks`, whose links a session's row shows and the views' queries read, so these views are checked on a plugin's links with no plugin's own reading of them.
 * It is never run: a check writes what a run of it printed (`tasksSaid`).
 */
const TASKS_DIR = path.resolve(__dirname, 'fixtures/acme/tasks');

/** The pins plugin the app ships beside this one, by name: Unfinished floats its pinned sessions and Now's sections hide its star, so it is in force wherever these views are, or switched off. */
export const PINS = 'claude-ui/pins';

/** The set-aside plugin the app ships beside this one, by name: Now's Not now section lists what it sets aside, by its day, and every section hides its bookmark, so it is in force wherever Now is, or switched off. */
export const SET_ASIDE = 'claude-ui/set-aside';

/** This plugin, the stand-in plugin of tasks, and the pins and set-aside plugins, as the app reads them. */
export async function readWithTasks(): Promise<{ views: PluginRead; tasks: PluginRead; pins: PluginRead; setAside: PluginRead }> {
  const tasks = await readPlugin(TASKS_DIR);
  if (tasks.problems.length > 0 || tasks.notes.length > 0) throw new Error(`the stand-in plugin of tasks does not read: ${[...tasks.problems, ...tasks.notes].join(' ')}`);
  const pins = await readPlugin(path.resolve(__dirname, '../..', 'pins'));
  const setAside = await readPlugin(path.resolve(__dirname, '../..', 'set-aside'));
  return { views: await readPlugin(path.resolve(__dirname, '..'), [pins, setAside]), tasks, pins, setAside };
}

/** The pins of `ids`, as the pins plugin keeps them beside each session. */
export const pinsOf = (...ids: string[]): { sessionData: Record<string, Record<string, unknown>> } => ({ sessionData: { [PINS]: Object.fromEntries(ids.map((id) => [id, true])) } });

/** Sessions `ids` set aside whenever, as the set-aside plugin keeps them beside each session, each since `at`. */
export const setAsideWhenever = (at: number, ...ids: string[]): Record<string, Record<string, unknown>> => ({ [SET_ASIDE]: Object.fromEntries(ids.map((id) => [id, { due: null, at, holds: at }])) });

/** A task as a check gives it: its number, and what the plugin tells of it, each left out where it tells nothing. */
export interface TestTask {
  n: number;
  title?: string;
  role?: 'owner' | null;
  settled?: boolean | null;
  state?: FactValue[];
  details?: DetailLine[];
}

/** The stand-in's kind, by its full name. */
export const TASK = 'acme/tasks/task';

/** A task's key, as the plugin keys it. */
const keyOf = (n: number): string => `T-${n}`;

/** A run of the plugin of tasks in which each session links the tasks given for it, labelled by key and title, and it tells what each says of itself; `problem` where it cannot tell. */
export function tasksSaid(bySession: Readonly<Record<string, readonly TestTask[]>>, problem: string | null = null): RunResult {
  const links = Object.fromEntries(Object.entries(bySession).map(([id, tasks]) => [id, tasks.map((task) => ({ kind: TASK, key: keyOf(task.n), label: task.title === undefined ? keyOf(task.n) : `${keyOf(task.n)} · ${task.title}`, details: [], muted: false, opens: { url: `https://tasks.acme.test/${keyOf(task.n)}` }, role: null, settled: null }))]));
  const all = Object.values(bySession).flat();
  const known = Object.fromEntries(
    all.map((task) => [
      keyOf(task.n),
      {
        names: [keyOf(task.n), String(task.n)],
        facts: { state: task.state ?? [] },
        ...(task.role === undefined ? {} : { role: task.role }),
        ...(task.settled === undefined ? {} : { settled: task.settled }),
        ...(task.details === undefined ? {} : { details: task.details }),
      },
    ]),
  );
  return { links, known: { [TASK]: known }, problem, next: null };
}
