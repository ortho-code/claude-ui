/**
 * EVERY CALL INTO A PLUGIN'S WINDOW CODE goes through `guarded`, so a throw from a plugin never stops the window: it is written to the log and named with the plugin where the window says such problems, and a second throw from the same place within `AGAIN_MS` switches the plugin off until it is loaded again or the app starts again.
 * Its main code stopping is said and counted here too, apart from its throws, since it stops only the main code (`mainStopped`).
 */

/** How soon a second throw from the same place switches a plugin off for the run. */
export const AGAIN_MS = 60_000;

/** What the guard tells: a line for the log, a plugin's problem to say, and a plugin to switch off for the run. */
export interface GuardTold {
  log(line: string): void;
  problem(plugin: string, text: string): void;
  switchOff(plugin: string): void;
}

let told: GuardTold = { log: () => undefined, problem: () => undefined, switchOff: () => undefined };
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

/** Say that plugin `plugin`'s main code stopped, for `reason`; answers true when it stopped within `AGAIN_MS` before, after which it stays stopped, its window code going on. */
export function mainStopped(plugin: string, reason: string, now = Date.now()): boolean {
  told.log(`${plugin}'s main code stopped: ${reason}`);
  const before = lastStop.get(plugin);
  lastStop.set(plugin, now);
  const again = before !== undefined && now - before <= AGAIN_MS;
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
  if (before !== undefined && now - before <= AGAIN_MS) {
    told.problem(plugin, `${plugin} threw again in ${where} (${message}), so it is switched off until you load it again or the app starts again.`);
    told.switchOff(plugin);
  } else told.problem(plugin, `${plugin} threw in ${where}: ${message}`);
}
