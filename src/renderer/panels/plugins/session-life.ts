import { guarded } from './guard';
import { hold } from './registry';

/**
 * Steps in a session's life a plugin's window code hears (decisions 0390 and 0398): a prompt you typed there; a finish, whose Undo calls back what each listener answered; a session going on from another; a delete; and sessions an Undo put back in the terminal area.
 * The app tells of them where it takes them, in the order the plugins listened; each call is guarded, so a throw is named with its plugin and costs only its own part.
 */

type PromptHeard = (id: string) => void;
type FinishHeard = (ids: readonly string[], act: readonly string[]) => unknown;
/** How a session went on from another: a fork, the session a `/clear` moved a tab to, or one started from it. */
export type ContinuedHow = 'fork' | 'clear' | 'start';
type ContinuedHeard = (from: string, to: string, how: ContinuedHow) => void;
type DeleteHeard = (ids: readonly string[]) => void;
type PutBackHeard = (ids: readonly string[]) => void;
/** Where a session was started: in a group of the grouping drawn, by the grouping's full name and the group's id. */
export interface StartedIn {
  grouping: string;
  group: string;
}
type StartedHeard = (id: string, where: StartedIn) => void;

const promptListeners: { plugin: string; heard: PromptHeard }[] = [];
const finishListeners: { plugin: string; heard: FinishHeard }[] = [];
const continuedListeners: { plugin: string; heard: ContinuedHeard }[] = [];
const deleteListeners: { plugin: string; heard: DeleteHeard }[] = [];
const startedListeners: { plugin: string; heard: StartedHeard }[] = [];
const putBackListeners: { plugin: string; heard: PutBackHeard }[] = [];

/** Add `entry` to `list` until the plugin goes or calls what this answers. */
export function listen<T>(list: T[], plugin: string, entry: T): () => void {
  list.push(entry);
  return hold(plugin, () => {
    const at = list.indexOf(entry);
    if (at >= 0) list.splice(at, 1);
  });
}

export const onPromptFor = (plugin: string, heard: PromptHeard): (() => void) => listen(promptListeners, plugin, { plugin, heard });
export const onFinishFor = (plugin: string, heard: FinishHeard): (() => void) => listen(finishListeners, plugin, { plugin, heard });
export const onContinuedFor = (plugin: string, heard: ContinuedHeard): (() => void) => listen(continuedListeners, plugin, { plugin, heard });
export const onDeleteFor = (plugin: string, heard: DeleteHeard): (() => void) => listen(deleteListeners, plugin, { plugin, heard });
export const onStartedFor = (plugin: string, heard: StartedHeard): (() => void) => listen(startedListeners, plugin, { plugin, heard });
export const onPutBackFor = (plugin: string, heard: PutBackHeard): (() => void) => listen(putBackListeners, plugin, { plugin, heard });

/** Tell the plugin of the grouping `where` names that session `id` was started in its group, before the session's tab is made. */
export function tellStarted(id: string, where: StartedIn): void {
  for (const { plugin, heard } of [...startedListeners]) if (where.grouping.startsWith(`${plugin}/`)) guarded(plugin, 'a started listener', () => heard(id, where));
}

/** Tell every plugin listening that session `to` goes on from `from`. */
export function tellContinued(from: string, to: string, how: ContinuedHow): void {
  for (const { plugin, heard } of [...continuedListeners]) guarded(plugin, 'a continued listener', () => heard(from, to, how));
}

/** Tell every plugin listening that an Undo put sessions `ids` back in the terminal area, in the order it put them back; nothing for none. */
export function tellPutBack(ids: readonly string[]): void {
  if (ids.length === 0) return;
  for (const { plugin, heard } of [...putBackListeners]) guarded(plugin, 'a put-back listener', () => heard(ids));
}

/** Tell every plugin listening that `ids` were deleted; nothing for none. */
export function tellDelete(ids: readonly string[]): void {
  if (ids.length === 0) return;
  for (const { plugin, heard } of [...deleteListeners]) guarded(plugin, 'a delete listener', () => heard(ids));
}

/**
 * Start a new session for plugin `plugin` in `cwd` by `open`, under an id minted here, handed first to `before` and awaited, a throw or a rejection of it named with the plugin; with `from`, told as going on from that session before its tab opens; answers the id once the tab is made.
 */
export async function startFor(plugin: string, cwd: string, options: { from?: string; before?: (id: string) => unknown }, open: (cwd: string, id: string) => Promise<void>): Promise<string> {
  const id = crypto.randomUUID();
  const { before, from } = options;
  // `guarded` names a throw and a rejection alike, so the rejection awaited here is only let go.
  if (before) await Promise.resolve(guarded(plugin, "its start's before", () => before(id))).catch(() => undefined);
  if (from !== undefined) tellContinued(from, id, 'start');
  await open(cwd, id);
  return id;
}

/** Tell every plugin listening that you typed a prompt in session `id`. */
export function tellPrompt(id: string): void {
  for (const { plugin, heard } of [...promptListeners]) guarded(plugin, 'a prompt listener', () => heard(id));
}

/** Tell every plugin listening that `ids` were finished, once written, with `act`, every session the finish was asked to take, since one finish may be written in several calls; answers what each answered for the finish's Undo, each guarded. */
export function tellFinish(ids: readonly string[], act: readonly string[] = ids): (() => void)[] {
  return [...finishListeners].flatMap(({ plugin, heard }) => {
    const answer = guarded(plugin, 'a finish listener', () => heard(ids, act));
    if (typeof answer !== 'function') return [];
    // Called with no arguments, as the window API promises its undo is.
    const undo = answer as () => void;
    return [() => guarded(plugin, "a finish listener's undo", undo)];
  });
}
