import { store } from '../../state/app';
import { guarded } from './guard';
import { listen } from './session-life';

/**
 * A FINISH AND AN UNFINISH WIDENED BY A PLUGIN (G19): before a finish a press asks for, each plugin's rule may answer more sessions it takes and a question to ask first; before every unfinish, more sessions it brings back.
 * The app keeps the one question, the one write, the one toast and the one Undo; each rule is asked once, in the order the plugins registered them, guarded, and an answer of the wrong shape is named with its plugin as a throw is.
 */

/** What a plugin asks before a finish it widens: a title and the lines under it. */
export interface FinishAsk {
  title: string;
  lines: readonly string[];
}

/** What a finish rule answers: more sessions the finish takes, and what to ask first; null for nothing. */
interface FinishWidening {
  more: readonly string[];
  ask?: FinishAsk;
}

type FinishRule = (ids: readonly string[], context: { ticked: boolean }) => FinishWidening | null;
type UnfinishRule = (ids: readonly string[]) => readonly string[];

const finishRules: { plugin: string; rule: FinishRule }[] = [];
const unfinishRules: { plugin: string; rule: UnfinishRule }[] = [];

export const widenFinishFor = (plugin: string, rule: FinishRule): (() => void) => listen(finishRules, plugin, { plugin, rule });
export const widenUnfinishFor = (plugin: string, rule: UnfinishRule): (() => void) => listen(unfinishRules, plugin, { plugin, rule });

const isIds = (value: unknown): value is readonly string[] => Array.isArray(value) && value.every((id) => typeof id === 'string');

/** `answer` as a finish widening, throwing for one of the wrong shape. */
function checkedWidening(answer: unknown): FinishWidening | null {
  if (answer === null || answer === undefined) return null;
  const { more, ask } = answer as Partial<FinishWidening>;
  if (!isIds(more)) throw new Error('its finish rule answered no list of session ids in more');
  if (ask === undefined) return { more };
  if (typeof ask.title !== 'string' || !isIds(ask.lines)) throw new Error("its finish rule's ask has no title or no list of lines");
  return { more, ask: { title: ask.title, lines: ask.lines } };
}

/** A finish of `ids` widened by every plugin's rule, with what they ask first; `ticked` where `ids` are the rows the bar of selecting several acts on. */
export function pluginsWidenFinish(ids: readonly string[], ticked: boolean): { more: string[]; asks: FinishAsk[] } {
  const more: string[] = [];
  const asks: FinishAsk[] = [];
  for (const { plugin, rule } of [...finishRules]) {
    const widening = guarded(plugin, 'its finish rule', () => checkedWidening(rule(ids, { ticked })));
    if (!widening) continue;
    more.push(...widening.more.filter((id) => !ids.includes(id) && !more.includes(id)));
    if (widening.ask) asks.push(widening.ask);
  }
  return { more, asks };
}

/**
 * Make `keys` unfinished, and what the plugins' rules bring back with them that is finished, in one write of main's; answers the finished sessions after it.
 * Every unfinish goes through it, a finish's Undo and a resume in claude included; `by` says a resume did, rather than you.
 */
export async function unfinishWork(keys: readonly string[], by?: 'resume'): Promise<Map<string, number>> {
  const { finished } = store.get();
  const more = pluginsWidenUnfinish(keys).filter((key) => finished.has(key));
  return new Map(Object.entries(await window.claudeUi.unfinish([...keys, ...more], ...(by === undefined ? [] : [by]))));
}

/** The sessions an unfinish made unfinished besides those asked for, what the plugins' rules brought back with them, by the finished sessions before and after it. */
export function cameBack(asked: readonly string[], before: ReadonlyMap<string, unknown>, after: ReadonlyMap<string, unknown>): string[] {
  return [...before.keys()].filter((id) => !after.has(id) && !asked.includes(id));
}

/** The sessions every plugin's rule brings back with an unfinish of `ids`, besides them. */
function pluginsWidenUnfinish(ids: readonly string[]): string[] {
  const more: string[] = [];
  for (const { plugin, rule } of [...unfinishRules]) {
    const answer = guarded(plugin, 'its unfinish rule', () => {
      const ruled: unknown = rule(ids);
      if (!isIds(ruled)) throw new Error('its unfinish rule answered no list of session ids');
      return ruled;
    });
    more.push(...(answer ?? []).filter((id) => !ids.includes(id) && !more.includes(id)));
  }
  return more;
}
