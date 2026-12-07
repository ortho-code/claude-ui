import { readFileSync, writeFileSync } from 'node:fs';
import { PLUGIN_DATA_VARIABLE, PLUGIN_RECORDS_VARIABLE, PLUGIN_VERSION, type KnownLink, type LinksOutput, type RecordsFile } from '../../shared/plugins/contract';
import { askGithub } from './ask';
import { approvalsOf, knownOf, nextRun } from './known';
import { keyOf, type Pr } from './prs';
import { readSeen, sessionsNow, writeSeen } from './seen';
import { linksOf, prsOf } from './session-links';
import type { Status } from './status';

/** Read a variable the app sets for every run, and stop where it is not set: the script is run by the app. */
function given(name: string): string {
  const value = process.env[name];
  if (value === undefined) throw new Error(`${name} is not set: this script is run by the app, which sets it.`);
  return value;
}

/** The minutes `next` writes for a wait in ms. */
const written = (next: number | 'off'): string => (next === 'off' ? 'off' : `${next / 60_000}m`);

async function main(): Promise<void> {
  const handed = JSON.parse(readFileSync(given(PLUGIN_RECORDS_VARIABLE), 'utf8')) as RecordsFile;
  const data = given(PLUGIN_DATA_VARIABLE);
  const handedPrs = new Map(Object.entries(handed.sessions).map(([session, records]) => [session, prsOf(records, handed.held[session] ?? [])]));
  const all = new Map<string, Pr>();
  for (const prs of sessionsNow(data, handedPrs, handed.full).values()) for (const pr of prs) if (!all.has(keyOf(pr))) all.set(keyOf(pr), pr);
  // On unless the person switched it off, as its default says.
  const ask = process.env.CLAUDE_UI_OPTION_ASK !== 'false';
  let statuses: ReadonlyMap<string, Status> = new Map();
  let problem: string | null = null;
  const known: Record<string, KnownLink | null> = {};
  if (ask) {
    const answer = await askGithub([...all.values()], readSeen(data));
    statuses = answer.statuses;
    problem = answer.problem;
    writeSeen(data, statuses, new Set(all.keys()));
    const approvals = approvalsOf(process.env.CLAUDE_UI_OPTION_APPROVALS);
    for (const [key, pr] of all) {
      const status = statuses.get(key);
      known[key] = status === undefined ? null : knownOf(pr, status, approvals);
    }
  }
  writeFileSync(given('CLAUDE_UI_CONTROL'), `next=${written(ask ? nextRun([...all.keys()], statuses, problem) : 'off')}\n`);
  const output: LinksOutput = {
    version: PLUGIN_VERSION,
    sessions: Object.fromEntries([...handedPrs].map(([session, prs]) => [session, linksOf(prs, statuses)])),
    known: { pr: known },
    problem,
  };
  process.stdout.write(JSON.stringify(output));
}

void main();
