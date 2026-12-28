import { isAgain } from '../../../shared/plugins/again';

/**
 * EVERY CALL INTO A PLUGIN'S WINDOW CODE goes through `guarded`, so a throw from a plugin never stops the window: it is written to the log and named with the plugin where the window says such problems, and a second throw from the same place within `AGAIN_MS` switches the plugin off until it is loaded again or the app starts again.
 * Its main code stopping is said and counted here too, apart from its throws, since it stops only the main code (`mainStopped`).
 */

/** What the guard tells: a line for the log, a plugin's problem to say, and a plugin to switch off for the run. */
export interface GuardTold {
  log(line: string): void;
  problem(plugin: string, text: string): void;
  switchOff(plugin: string): void;
  /** Take back `text`, said of the plugin before, where nothing was said of it since. */
  takeBack(plugin: string, text: string): void;
}

let told: GuardTold = { log: () => undefined, problem: () => undefined, switchOff: () => undefined, takeBack: () => undefined };
/** When each plugin last threw from each place, by `<plugin>\n<where>`. */
const lastThrow = new Map<string, number>();

/** Who hears of a plugin's throws; the loader, as the window starts. */
export function tellGuard(given: GuardTold): void {
  told = given;
}

/** Forget when plugin `plugin` threw and stopped, as it starts afresh, so what its code did before counts for nothing. */
export function forgetCounts(plugin: string): void {
  for (const key of [...lastThrow.keys()]) if (key.startsWith(`${plugin}\n`)) lastThrow.delete(key);
  lastStop.delete(plugin);
  refusals.delete(plugin);
}

/** Run `fn`, a call into plugin `plugin`'s code at `where`, such as `activate`; a throw answers undefined, after it is said, and a promise it answers that rejects is said as a throw. */
export function guarded<T>(plugin: string, where: string, fn: () => T, now = Date.now()): T | undefined {
  try {
    const answer = fn();
    if (answer instanceof Promise) answer.catch((error: unknown) => threw(plugin, where, error));
    return answer;
  } catch (error) {
    threw(plugin, where, error, now);
    return undefined;
  }
}

/** When each plugin's main code last stopped, by the plugin's name. */
const lastStop = new Map<string, number>();

/** What was said of each plugin whose main code main would not run, by the plugin's name, until it runs, stops or goes. */
const refusals = new Map<string, string>();

/** Say that main would not run plugin `plugin`'s main code, for `reason`, once however often it is asked; no stop of the plugin's own, so it counts as none. */
export function mainRefused(plugin: string, reason: string): void {
  const text = `${plugin}'s main code does not run: ${reason}.`;
  if (refusals.get(plugin) === text) return;
  refusals.set(plugin, text);
  told.log(text);
  told.problem(plugin, text);
}

/** Forget what was said of main not running plugin `plugin`'s main code, so the next refusal is said again. */
export const forgetRefusal = (plugin: string): void => void refusals.delete(plugin);

/** Take back that main would not run plugin `plugin`'s main code, now that it runs. */
export function mainRuns(plugin: string): void {
  const text = refusals.get(plugin);
  if (text === undefined) return;
  refusals.delete(plugin);
  told.takeBack(plugin, text);
}

/** Say that plugin `plugin`'s main code stopped, for `reason`; answers true when it stopped within `AGAIN_MS` before, after which it stays stopped, its window code going on. */
export function mainStopped(plugin: string, reason: string, now = Date.now()): boolean {
  told.log(`${plugin}'s main code stopped: ${reason}`);
  forgetRefusal(plugin);
  const before = lastStop.get(plugin);
  lastStop.set(plugin, now);
  const again = isAgain(before, now);
  told.problem(plugin, again ? `${plugin}'s main code stopped again (${reason}), so it stays stopped until you load the plugin again or the app starts again.` : `${plugin}'s main code stopped (${reason}), and starts again.`);
  return again;
}

/** Say plugin `plugin`'s throw at `where`, and switch it off for the run when it threw from there within `AGAIN_MS` before. */
export function threw(plugin: string, where: string, error: unknown, now = Date.now()): void {
  const message = error instanceof Error ? error.message : String(error);
  told.log(`${plugin} threw in ${where}: ${error instanceof Error ? (error.stack ?? message) : message}`);
  const key = `${plugin}\n${where}`;
  const before = lastThrow.get(key);
  lastThrow.set(key, now);
  if (isAgain(before, now)) {
    told.problem(plugin, `${plugin} threw again in ${where} (${message}), so it is switched off until you load it again or the app starts again.`);
    told.switchOff(plugin);
  } else told.problem(plugin, `${plugin} threw in ${where}: ${message}`);
}
