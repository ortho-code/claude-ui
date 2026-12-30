import path from 'node:path';
import { readPlugin, type PluginRead, type RunResult } from '@ortho-code/claude-ui-plugin-kit/testing';
import { approvalsOf, knownOf, nextRun } from '../known';
import { keyOf, prFromUrl, type Pr } from '../prs';
import { linksOf, PR } from '../session-links';
import type { Status } from '../status';

/** The plugin's folder, and the pull-requests plugin's beside it, which it requires. */
export const GITHUB_DIR = path.resolve(__dirname, '..');

/** The two plugins a PR is drawn by, as the app reads them: pull-requests, which declares the kind, then github, which links them. */
export async function readPrPlugins(): Promise<{ pullRequests: PluginRead; github: PluginRead }> {
  return { pullRequests: await readPlugin(path.resolve(GITHUB_DIR, '../pull-requests')), github: await readPlugin(GITHUB_DIR) };
}

const prOf = (url: string): Pr => {
  const pr = prFromUrl(url);
  if (pr === null) throw new Error(`${url} is no PR's page`);
  return pr;
};

/**
 * A run of the plugin in which GitHub said `statuses`, by each PR's page, of the PRs each session links, by page: what it prints, read by its own reading (`linksOf`, `knownOf`), with the approvals each repository needs; `problem` where it could not ask.
 * A PR GitHub said nothing of is linked with nothing known of it.
 */
export function said(bySession: Readonly<Record<string, readonly string[]>>, statuses: Readonly<Record<string, Status>>, more: { problem?: string | null; approvals?: Record<string, number> } = {}): RunResult {
  const approvals = approvalsOf(JSON.stringify(Object.entries(more.approvals ?? {}).map(([repository, count]) => ({ repository, count }))));
  const byKey = new Map(Object.entries(statuses).map(([url, status]) => [keyOf(prOf(url)), status]));
  const links = Object.fromEntries(Object.entries(bySession).map(([id, urls]) => [id, linksOf(urls.map(prOf), byKey).map((link) => ({ ...link, kind: PR, details: link.details ?? [], muted: false, role: null, settled: null }))]));
  const prs = Object.values(bySession).flat().map(prOf);
  const known = Object.fromEntries(
    prs.flatMap((pr) => {
      const status = byKey.get(keyOf(pr));
      return status === undefined ? [] : [[keyOf(pr), knownOf(pr, status, approvals)]];
    }),
  );
  const problem = more.problem ?? null;
  return { links, known: { [PR]: known }, problem, next: nextRun(prs.map(keyOf), byKey, problem) };
}
