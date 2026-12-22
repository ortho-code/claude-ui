import { guarded } from './guard';
import { hold } from './registry';

/**
 * Steps in a session's life a plugin's window code hears (decision 0390): a prompt you typed there, and a finish, whose Undo calls back what each listener answered.
 * The app tells of them where it takes them, in the order the plugins listened; each call is guarded, so a throw is named with its plugin and costs only its own part.
 */

type PromptHeard = (id: string) => void;
type FinishHeard = (ids: readonly string[]) => unknown;

const promptListeners: { plugin: string; heard: PromptHeard }[] = [];
const finishListeners: { plugin: string; heard: FinishHeard }[] = [];

/** Add `entry` to `list` until the plugin goes or calls what this answers. */
function listen<T>(list: T[], plugin: string, entry: T): () => void {
  list.push(entry);
  return hold(plugin, () => {
    const at = list.indexOf(entry);
    if (at >= 0) list.splice(at, 1);
  });
}

export const onPromptFor = (plugin: string, heard: PromptHeard): (() => void) => listen(promptListeners, plugin, { plugin, heard });
export const onFinishFor = (plugin: string, heard: FinishHeard): (() => void) => listen(finishListeners, plugin, { plugin, heard });

/** Tell every plugin listening that you typed a prompt in session `id`. */
export function tellPrompt(id: string): void {
  for (const { plugin, heard } of [...promptListeners]) guarded(plugin, 'a prompt listener', () => heard(id));
}

/** Tell every plugin listening that `ids` were finished, once written; answers what each answered for the finish's Undo, each guarded. */
export function tellFinish(ids: readonly string[]): (() => void)[] {
  return [...finishListeners].flatMap(({ plugin, heard }) => {
    const answer = guarded(plugin, 'a finish listener', () => heard(ids));
    if (typeof answer !== 'function') return [];
    // Called with no arguments, as the window API promises its undo is.
    const undo = answer as () => void;
    return [() => guarded(plugin, "a finish listener's undo", undo)];
  });
}
