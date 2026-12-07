import { spawn } from 'node:child_process';
import { keyOf, type Pr } from './prs';
import { stateOf, statusOf, withKnownConflict, type Status } from './status';

/**
 * Asking GitHub what it says of PRs: one `gh api graphql` request a chunk of them, every field of an open PR, and only the state of one whose state may have changed to open.
 */

/** Your role, and whether you reviewed, were asked to, and on which commit. */
const ROLE_FIELDS = 'viewerDidAuthor viewerLatestReview{state commit{oid}} viewerLatestReviewRequest{id}';

/** At most this many reviewers' latest reviews are read; a PR with more counts its approvals among these. */
const REVIEWERS = 20;

const NAME_FIELDS = 'title author{login ...on User{name}}';
const DATE_FIELDS = 'createdAt mergedAt closedAt';
const FULL_FIELDS = `state isDraft reviewDecision mergeable commits(last:1){nodes{commit{statusCheckRollup{state}}}} headRefOid latestOpinionatedReviews(first:${REVIEWERS},writersOnly:true){nodes{id state}} ${ROLE_FIELDS} ${NAME_FIELDS} ${DATE_FIELDS}`;
const STATE_FIELDS = `state ${ROLE_FIELDS} ${NAME_FIELDS} ${DATE_FIELDS}`;

/** PRs in one request: every field of an open PR is many nodes, so fewer of those; a state is one. */
const FULL_PER_REQUEST = 25;
const STATE_PER_REQUEST = 100;

/** How long one request may take: a run is stopped after 60 s, and a first one asks a few in a row (measured 2026-12-07: under 4 s each). */
const GH_TIMEOUT_MS = 25_000;

/** What one `gh` call gave. */
export interface GhRun {
  code: number | null;
  stdout: string;
  stderr: string;
  stopped?: boolean;
}

/**
 * Run `gh api graphql` with `args`: `CLAUDE_UI_GH` where it is set, as a test sets a stand-in, else `gh` on the path the app runs it with.
 * One still going after `GH_TIMEOUT_MS` is stopped, and says so.
 */
export function runGh(args: string[]): Promise<GhRun> {
  return new Promise((resolve) => {
    const child = spawn(process.env.CLAUDE_UI_GH ?? 'gh', ['api', 'graphql', ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill();
      resolve({ code: null, stdout: '', stderr: '', stopped: true });
    }, GH_TIMEOUT_MS);
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => (stdout += chunk));
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => (stderr += chunk));
    child.on('error', (error) => {
      clearTimeout(timer);
      // A program that is not there is what a shell reports as 127.
      resolve({ code: (error as NodeJS.ErrnoException).code === 'ENOENT' ? 127 : null, stdout, stderr: stderr || error.message });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
  });
}

/** Why a `gh` call gave no answer, in words for the person: 127 is a command that is not there, 4 is `gh`'s for one that needs a login (`gh help exit-codes`); otherwise the last line `gh` wrote says it. */
export function failureOf(run: GhRun): string {
  if (run.stopped) return `gh did not answer in ${GH_TIMEOUT_MS / 1000} s`;
  if (run.code === 127) return 'gh was not found';
  if (run.code === 4) return 'gh is not logged in; run gh auth login';
  const said = run.stderr.trim().split('\n').filter(Boolean).at(-1);
  if (said) return said.replace(/^gh: /, '');
  return run.code === null ? 'gh ended without an exit code' : `gh ended with exit code ${run.code}`;
}

/** A repository's PRs as one `repository` field of a query asks them. */
interface RepositoryAsk {
  repository: string;
  owner: string;
  name: string;
  numbers: number[];
}

/** A repository's owner and name, null for one that is not `owner/name`. */
function ownerAndName(repository: string): { owner: string; name: string } | null {
  const [owner, name, ...rest] = repository.split('/');
  return owner && name && rest.length === 0 ? { owner, name } : null;
}

/** The PRs grouped by repository, in the order first met, which is the order of their `repository` fields in a query and of the aliases its answer comes back under; one not `owner/name` is never asked. */
function byRepository(prs: readonly Pr[]): RepositoryAsk[] {
  const groups = new Map<string, RepositoryAsk>();
  for (const { repository, number } of prs) {
    const parts = ownerAndName(repository);
    if (!parts) continue;
    const group = groups.get(repository) ?? { repository, ...parts, numbers: [] };
    group.numbers.push(number);
    groups.set(repository, group);
  }
  return [...groups.values()];
}

/**
 * The `gh api graphql` arguments asking `fields` of each PR: a `repository` field per repository, aliased `r0`, `r1`…, holding a `pullRequest` field per PR, aliased `p<number>`.
 * A repository's owner and name go in as variables, so nothing a transcript wrote is read as query syntax.
 */
export function queryArgs(prs: readonly Pr[], fields: string): string[] {
  const groups = byRepository(prs);
  const declared = groups.map((_, index) => `$o${index}:String!,$n${index}:String!`).join(',');
  const parts = groups.map(({ numbers }, index) => `r${index}:repository(owner:$o${index},name:$n${index}){${numbers.map((number) => `p${number}:pullRequest(number:${number}){${fields}}`).join(' ')}}`);
  const variables = groups.flatMap(({ owner, name }, index) => ['-f', `o${index}=${owner}`, '-f', `n${index}=${name}`]);
  return ['-f', `query=query(${declared}){${parts.join(' ')}}`, ...variables];
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * What a request answered for each PR it asked, by its key: GitHub's node for it, or null where it found none; null for an answer with no `data` at all.
 * `gh` exits 1 when GitHub found some of what was asked and not the rest, and still prints the `data` it found, which is read the same.
 */
export function answeredNodes(stdout: string, prs: readonly Pr[]): Map<string, unknown> | null {
  let answer: unknown;
  try {
    answer = JSON.parse(stdout);
  } catch {
    return null;
  }
  if (!isObject(answer) || !isObject(answer.data)) return null;
  const data = answer.data;
  const nodes = new Map<string, unknown>();
  byRepository(prs).forEach(({ repository, numbers }, index) => {
    const repo = data[`r${index}`];
    for (const number of numbers) nodes.set(keyOf({ repository, number }), isObject(repo) ? (repo[`p${number}`] ?? null) : null);
  });
  return nodes;
}

/** `items` in runs of at most `size`. */
function chunks<T>(items: readonly T[], size: number): T[][] {
  const runs: T[][] = [];
  for (let at = 0; at < items.length; at += size) runs.push(items.slice(at, at + size));
  return runs;
}

/** What GitHub says of the PRs asked, by key, over what it said before; and why it could not answer, where it could not. */
export interface Answer {
  statuses: Map<string, Status>;
  problem: string | null;
}

/**
 * What GitHub says now of each of `prs`, after asking every field of each one `seen` as open, and the state of each one not seen as merged, then every field of each that turned out open.
 * A merged PR is not asked again, since it cannot change; a PR GitHub did not find has no status; the first request with no answer stops the rest, and each PR not asked keeps what was seen of it.
 * A conflict GitHub is still working out after a push keeps the conflict seen before.
 */
export async function askGithub(prs: readonly Pr[], seen: ReadonlyMap<string, Status>, gh: (args: string[]) => Promise<GhRun> = runGh): Promise<Answer> {
  const statuses = new Map(seen);
  // Each PR once, as spelt where first met.
  const named = new Map<string, Pr>();
  for (const pr of prs) if (ownerAndName(pr.repository) !== null && !named.has(keyOf(pr))) named.set(keyOf(pr), pr);
  const asked = [...named.values()];
  const stateOfSeen = (pr: Pr): Status['state'] | undefined => seen.get(keyOf(pr))?.state;
  const keep = (pr: Pr, status: Status | null): void => {
    if (status === null) statuses.delete(keyOf(pr));
    else statuses.set(keyOf(pr), withKnownConflict(status, seen.get(keyOf(pr))));
  };
  const nowOpen: Pr[] = [];
  const fetch = async (run: readonly Pr[], fields: string, size: number, take: (pr: Pr, node: unknown) => void): Promise<string | null> => {
    for (const chunk of chunks(run, size)) {
      const result = await gh(queryArgs(chunk, fields));
      const nodes = answeredNodes(result.stdout, chunk);
      if (nodes === null) return failureOf(result);
      for (const pr of chunk) take(pr, nodes.get(keyOf(pr)));
    }
    return null;
  };
  let problem = await fetch(
    asked.filter((pr) => stateOfSeen(pr) === 'open'),
    FULL_FIELDS,
    FULL_PER_REQUEST,
    (pr, node) => keep(pr, statusOf(node)),
  );
  problem ??= await fetch(
    asked.filter((pr) => stateOfSeen(pr) !== 'open' && stateOfSeen(pr) !== 'merged'),
    STATE_FIELDS,
    STATE_PER_REQUEST,
    (pr, node) => {
      if (stateOf(node) === 'open') nowOpen.push(pr);
      else keep(pr, statusOf(node));
    },
  );
  problem ??= await fetch(nowOpen, FULL_FIELDS, FULL_PER_REQUEST, (pr, node) => keep(pr, statusOf(node)));
  return { statuses, problem };
}
