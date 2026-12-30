import { readFileSync, writeFileSync } from 'node:fs';
import { PLUGIN_DATA_VARIABLE, PLUGIN_RECORDS_VARIABLE, LINKS_FORMAT, type KnownLink, type LinksOutput, type RecordsFile } from '@ortho-code/claude-ui-plugin-kit';
import { askGithub, runGh } from './ask';
import { FIND_FOR_MS, findKey, findPrs, NOT_A_PR, type Asked } from './find';
import { approvalsOf, knownOf, namesOf, nextRun } from './known';
import { keyOf, prFromUrl, type Pr } from './prs';
import { readFound, readSeen, sessionsNow, writeFound, writeSeen } from './seen';
import { linksOf, PR, sessionOf, withPrs, type SessionRead } from './session-links';
import type { Status } from './status';

/** Read a variable the app sets for every run, and stop where it is not set: the script is run by the app. */
function given(name: string): string {
  const value = process.env[name];
  if (value === undefined) throw new Error(`${name} is not set: this script is run by the app, which sets it.`);
  return value;
}

/** What the plugin says while asking is switched off, which a section reading what GitHub says of a PR, and a PR's mark, show in place of it. */
const ASK_OFF = 'Asking GitHub is switched off in Settings › Plugins';

/** The minutes `next` writes for a wait in ms. */
const written = (next: number | 'off'): string => (next === 'off' ? 'off' : `${next / 60_000}m`);

/** A session's PRs: those finding linked to it first, then its own, each once. */
function prsWithFound(read: SessionRead, linked: readonly string[]): Pr[] {
  const found = linked.flatMap((url) => {
    const pr = prFromUrl(url);
    return pr === null ? [] : [pr];
  });
  return withPrs(found, read.prs);
}

async function main(): Promise<void> {
  const handed = JSON.parse(readFileSync(given(PLUGIN_RECORDS_VARIABLE), 'utf8')) as RecordsFile;
  const data = given(PLUGIN_DATA_VARIABLE);
  const handedRead = new Map(Object.entries(handed.sessions).map(([session, records]) => [session, sessionOf(records, handed.held[session] ?? [])]));
  const sessions = sessionsNow(data, handedRead, handed.full);
  // On unless the person switched it off, as its default says.
  const ask = process.env.CLAUDE_UI_OPTION_ASK !== 'false';
  const found = readFound(data);
  const toPrint = new Set(handedRead.keys());
  let problem: string | null = ask ? null : ASK_OFF;
  let stillToFind = false;
  if (ask) {
    const now = Date.now();
    const asked: Asked[] = [...sessions].flatMap(([session, read]) => read.toFind.map((find) => ({ session, find }))).filter((each) => now - Date.parse(each.find.at) < FIND_FOR_MS && !found.settled.has(findKey(each)));
    const finds = await findPrs(asked, runGh);
    // In the log rather than as its problem, which would take the place of what GitHub said of every PR it was asked about.
    if (finds.problem !== null) console.error(`PRs the sessions made or posted on could not be looked for: ${finds.problem}`);
    for (const each of asked) {
      const url = finds.settled.get(findKey(each));
      if (url === undefined) {
        stillToFind = true;
        continue;
      }
      found.settled.set(findKey(each), url);
      if (url === NOT_A_PR) continue;
      const linked = found.linked.get(each.session) ?? [];
      if (!linked.includes(url)) found.linked.set(each.session, [...linked, url]);
      // Printed again, whether it was handed or not.
      toPrint.add(each.session);
    }
  }
  const prsBySession = new Map([...sessions].map(([session, read]) => [session, prsWithFound(read, found.linked.get(session) ?? [])]));
  const all = new Map<string, Pr>();
  for (const prs of prsBySession.values()) for (const pr of prs) if (!all.has(keyOf(pr))) all.set(keyOf(pr), pr);
  let statuses: ReadonlyMap<string, Status> = new Map();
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
  } else {
    // What was last seen names each PR by its title still; nothing more of it is told, since a status may be stale.
    statuses = readSeen(data);
    for (const [key, pr] of all) known[key] = { names: namesOf(pr) };
  }
  const next = ask ? nextRun([...all.keys()], statuses, problem) : 'off';
  // What is still to find is looked for again in five minutes at the latest.
  const later = stillToFind && (next === 'off' || next > 5 * 60_000) ? 5 * 60_000 : next;
  writeFileSync(given('CLAUDE_UI_CONTROL'), `next=${written(later)}\n`);
  const output: LinksOutput = {
    format: LINKS_FORMAT,
    sessions: Object.fromEntries([...toPrint].map((session) => [session, linksOf(prsBySession.get(session) ?? [], statuses)])),
    known: { [PR]: known },
    problem,
  };
  process.stdout.write(JSON.stringify(output));
  // Kept only once the output is written: a run that fails before then finds the same again, and prints it.
  writeFound(data, found, new Set(sessions.keys()));
}

void main();
