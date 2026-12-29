import type { DiffBases } from '../diff.js';
import type { LogLevel } from '../log.js';
import type { HostApi } from '../main-code.js';

/**
 * WHAT THESE HELPERS NEED of the process that runs them: where a line for the log goes, the environment git is run with, and the bases kept for each project.
 * A plugin's main code ties the lines and the bases to its host (`tieToHost`), and its git runs with the environment its thread was given; the app ties them to its own.
 */
export interface Ties {
  log(level: LogLevel, area: string, message: string): void;
  /** Say a line only the first time it is said. */
  logOnce(level: LogLevel, area: string, message: string): void;
  env(): NodeJS.ProcessEnv;
  bases(repoRoot: string): Promise<DiffBases>;
}

/** Until they are tied, lines go nowhere, git runs with this process's environment, and asking for the kept bases fails. */
const ties: Ties = {
  log: () => undefined,
  logOnce: () => undefined,
  env: () => process.env,
  bases: () => Promise.reject(new Error('no source of the kept bases is set')),
};

/** Tie the helpers to `to` from now on, each part it leaves out staying as it was. */
export function tie(to: Partial<Ties>): void {
  Object.assign(ties, to);
}

/** Tie the helpers a plugin's main code bundles to its host: their lines said in the app's log, each after its area, and the bases kept for each project read from the app. */
export function tieToHost(host: HostApi): void {
  const said = new Set<string>();
  const log: Ties['log'] = (level, area, message) => host.log(level, `${area}: ${message}`);
  tie({
    log,
    logOnce: (level, area, message) => {
      const line = `${level}\n${area}\n${message}`;
      if (said.has(line)) return;
      said.add(line);
      log(level, area, message);
    },
    bases: (repoRoot) => host.bases.kept(repoRoot),
  });
}

export const log: Ties['log'] = (level, area, message) => ties.log(level, area, message);
export const logOnce: Ties['logOnce'] = (level, area, message) => ties.logOnce(level, area, message);
export const helperEnv = (): NodeJS.ProcessEnv => ties.env();
export const keptBases = (repoRoot: string): Promise<DiffBases> => ties.bases(repoRoot);
