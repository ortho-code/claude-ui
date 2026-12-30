import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { HandedRecord } from '@ortho-code/claude-ui-plugin-kit';
import { readPlugin, runPlugin, type PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';
import { PR } from '../session-links';

const DIR = path.resolve(__dirname, '..');
let github: PluginRead;
let pullRequests: PluginRead;
beforeAll(async () => {
  github = await readPlugin(DIR);
  pullRequests = await readPlugin(path.resolve(DIR, '../pull-requests'));
});

/** A `pr-link` record naming PR `n` of `repository`. */
const linked = (repository: string, n: number): HandedRecord => ({ kind: 'record', record: { type: 'pr-link', prNumber: n, prRepository: repository, prUrl: `https://github.com/${repository}/pull/${n}` } });
/** A shell call claude made at `at`. */
const shell = (command: string, at = '2026-12-07T10:00:00Z'): HandedRecord => ({ kind: 'tool', tool: 'Bash', id: 'call', at, input: { command } });

// GitHub is not asked here: what a session links is read from its records alone.
const run = (sessions: Record<string, HandedRecord[]>, held: Record<string, { kind: string; url: string }[]> = {}): ReturnType<typeof runPlugin> => runPlugin(github, { sessions, held, requires: [pullRequests], options: { ask: false } });

describe('the github plugin', () => {
  it('reads with no mistake or note, adding links to the pull-requests plugin’s kind', () => {
    expect(github.problems).toEqual([]);
    expect(github.notes).toEqual([]);
    expect(github.manifest!.requires).toEqual(['claude-ui/pull-requests']);
    expect(github.manifest!.links!.adds).toEqual([PR]);
  });

  it('links a session to each PR its records name, once, keyed by its host, named by its number, opening its page', () => {
    const result = run({ s1: [linked('Acme/App', 7), linked('acme/app', 7), shell('gh pr review https://github.com/acme/app/pull/9 --approve')] });
    if ('refused' in result) throw new Error(result.refused);
    expect(result.links.s1.map((link) => [link.key, link.label, link.opens])).toEqual([
      ['github.com/acme/app#7', '#7', { url: 'https://github.com/Acme/App/pull/7' }],
      ['github.com/acme/app#9', '#9', { url: 'https://github.com/acme/app/pull/9' }],
    ]);
  });

  it('names each PR by its number alone, also where a session’s PRs span two repositories, the line under it naming its repository', () => {
    const result = run({ s1: [linked('acme/app', 7), linked('acme/web', 2)] });
    if ('refused' in result) throw new Error(result.refused);
    expect(result.links.s1.map((link) => link.label)).toEqual(['#7', '#2']);
  });

  it('puts first the PR a panel’s row held a session to, and leaves a held link of another kind to its own plugins', () => {
    const result = run({ s1: [linked('acme/app', 7)] }, { s1: [{ kind: 'ticket', url: 'https://tracker.example/T-1' }, { kind: PR, url: 'https://github.com/acme/app/pull/3' }] });
    if ('refused' in result) throw new Error(result.refused);
    expect(result.links.s1.map((link) => link.key)).toEqual(['github.com/acme/app#3', 'github.com/acme/app#7']);
  });

  it('prints no link for a session whose records name no PR', () => {
    const result = run({ s1: [shell('gh pr list')] });
    if ('refused' in result) throw new Error(result.refused);
    expect(Object.keys(result.links).filter((session) => result.links[session].length > 0)).toEqual([]);
  });
});
