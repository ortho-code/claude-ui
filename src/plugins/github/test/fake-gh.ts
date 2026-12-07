import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { GhRun } from '../ask';

/** The fields a state request asks, which a stand-in answers alone where the request is not for every field. */
const STATE_ASKED = ['state', 'viewerDidAuthor', 'viewerLatestReview', 'viewerLatestReviewRequest', 'title', 'author', 'createdAt', 'mergedAt', 'closedAt'];

/** What one request asked: every field or the state alone, and the PRs, as `owner/repo#n`, or the branches looked for, as `owner/repo@branch`. */
export interface Asked {
  full: boolean;
  refs: string[];
}

/** GitHub's answer to `args` from `nodes`, as GraphQL gives it, and what was asked: a PR by `owner/repo#n`, which asked whether it is an issue or a PR answers as a PR unless it says `__typename: 'Issue'`, and the PRs made from a branch, newest first, by `owner/repo@branch`. */
function answer(args: readonly string[], nodes: Readonly<Record<string, unknown>>): { data: Record<string, Record<string, unknown>>; asked: Asked } {
  const query = args[1].slice('query='.length);
  const variables = new Map<string, string>();
  for (let at = 2; at < args.length; at += 2) {
    const [name, ...value] = args[at + 1].split('=');
    variables.set(name, value.join('='));
  }
  const full = query.includes('reviewDecision');
  const blocks = query.split(/ ?r(\d+):repository\(/).slice(1);
  const data: Record<string, Record<string, unknown>> = {};
  const refs: string[] = [];
  for (let at = 0; at < blocks.length; at += 2) {
    const index = blocks[at];
    const repository = `${variables.get(`o${index}`)}/${variables.get(`n${index}`)}`;
    const repo: Record<string, unknown> = {};
    data[`r${index}`] = repo;
    if (blocks[at + 1].startsWith(`owner:$o${index},name:$n${index}){pullRequests(headRefName:`)) {
      const ref = `${repository}@${variables.get(`h${index}`)}`;
      refs.push(ref);
      repo.pullRequests = { nodes: nodes[ref] ?? [] };
      continue;
    }
    for (const [, number] of blocks[at + 1].matchAll(/p(\d+):pullRequest/g)) {
      const ref = `${repository}#${number}`;
      refs.push(ref);
      const node = nodes[ref] as Record<string, unknown> | undefined;
      repo[`p${number}`] = node === undefined ? null : full ? node : Object.fromEntries(STATE_ASKED.filter((field) => field in node).map((field) => [field, node[field]]));
    }
  }
  for (const [, index] of query.matchAll(/m(\d+):repository\(/g)) {
    const ref = `${variables.get(`o${index}`)}/${variables.get(`n${index}`)}#${variables.get(`i${index}`)}`;
    refs.push(ref);
    const node = nodes[ref] as Record<string, unknown> | undefined;
    data[`m${index}`] = { issueOrPullRequest: node === undefined ? null : { __typename: 'PullRequest', url: `https://github.com/${ref.replace('#', '/pull/')}`, ...node } };
  }
  return { data, asked: { full, refs } };
}

/** A stand-in for `gh api graphql` in the test's own process, answering from `nodes`; `failure`, once set, is what every later call gives. */
export function fakeGh(nodes: Readonly<Record<string, unknown>>): { gh: (args: string[]) => Promise<GhRun>; asks: Asked[]; state: { failure: GhRun | null } } {
  const asks: Asked[] = [];
  const state = { failure: null as GhRun | null };
  const gh = (args: string[]): Promise<GhRun> => {
    const { data, asked } = answer(args, nodes);
    asks.push(asked);
    return Promise.resolve(state.failure ?? { code: 0, stdout: JSON.stringify({ data }), stderr: '' });
  };
  return { gh, asks, state };
}

/**
 * A stand-in `gh` program for a run of the script, answering from `nodes` as `fakeGh` does, and writing each request it was asked to a file beside it; given to the run as `CLAUDE_UI_GH`.
 * It is a Node script of this file's own answering, so the two stand-ins cannot answer differently.
 */
export function fakeGhProgram(nodes: Readonly<Record<string, unknown>>): { env: Record<string, string>; asks: () => Asked[] } {
  const dir = mkdtempSync(path.join(tmpdir(), 'claude-ui-fake-gh-'));
  const log = path.join(dir, 'asks.jsonl');
  writeFileSync(log, '');
  writeFileSync(path.join(dir, 'nodes.json'), JSON.stringify(nodes));
  const program = path.join(dir, 'gh');
  writeFileSync(
    program,
    `#!${process.execPath}
const fs = require('node:fs');
const STATE_ASKED = ${JSON.stringify(STATE_ASKED)};
const answer = ${answer.toString()};
const args = process.argv.slice(4);
const { data, asked } = answer(args, JSON.parse(fs.readFileSync(${JSON.stringify(path.join(dir, 'nodes.json'))}, 'utf8')));
fs.appendFileSync(${JSON.stringify(log)}, JSON.stringify(asked) + '\\n');
process.stdout.write(JSON.stringify({ data }));
`,
  );
  chmodSync(program, 0o755);
  return {
    env: { CLAUDE_UI_GH: program },
    asks: () =>
      readFileSync(log, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line) as Asked),
  };
}
