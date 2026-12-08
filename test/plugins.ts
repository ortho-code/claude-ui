import { readFileSync } from 'node:fs';
import path from 'node:path';
import { registerAppKinds } from '../src/kinds';
import { artifactLinks } from '../bundled/plugins/claude-ui/artifacts/artifacts';
import { approvalsOf, knownOf } from '../bundled/plugins/claude-ui/github/known';
import { keyOf, prFromUrl, type Pr } from '../bundled/plugins/claude-ui/github/prs';
import { linksOf } from '../bundled/plugins/claude-ui/github/session-links';
import type { Status } from '../bundled/plugins/claude-ui/github/status';
import { CORE_ROW_MARKS } from '../src/shared/views/view';
import type { FactValue, HandedRecord, KindManifest, KnownLink, LinksPart, PluginManifest } from '../src/shared/plugins/contract';
import { checkPluginManifest } from '../src/shared/plugins/manifest';
import type { PluginLinks, StoredLink } from '../src/shared/plugins/stored-link';
import type { LoadedPlugin } from '../src/main/plugins/runs';

/** The artifacts plugin as main loads it, ready to start. */
export const artifactsPlugin = (): LoadedPlugin => ({ name: 'claude-ui/artifacts', dir: ARTIFACTS_PLUGIN_DIR, manifest: artifactsManifest, revision: 'test', added: [], needsYou: [], options: {} });

/** A kind of link as a checked manifest gives it, called `id` throughout, with no pill, `has:`, settling, words, roles or fields unless `more` gives them. */
export const kindManifest = (id: string, more: Partial<KindManifest> = {}): KindManifest => ({ id, icon: 'check', one: id, many: `${id}s`, how: 'here', menu: `${id}s`, has: null, pill: null, inTooltip: false, settles: null, words: false, roles: [], fields: [], standing: [], waitsOn: {}, ...more });

/** What main tells of a plugin: its kinds, its links by session, and nothing known of them beyond, unless `more` gives it. */
export const pluginReport = (plugin: string, kinds: readonly KindManifest[], sessions: Readonly<Record<string, readonly StoredLink[]>>, more: Partial<PluginLinks> = {}): PluginLinks => ({ plugin, kinds, sessions, known: {}, problem: null, ...more });

/** The artifacts plugin's folder in the repo, whose manifest the tests read rather than copy; by `__dirname`, which both the unit tests and the window's checks give a module. */
const ARTIFACTS_PLUGIN_DIR = path.resolve(__dirname, '../bundled/plugins/claude-ui/artifacts');

/** The artifacts plugin's manifest, checked as the app checks it, against the ids of the app's own kinds and row marks. */
const artifactsManifest = ((): PluginManifest & { links: LinksPart } => {
  const checked = checkPluginManifest('claude-ui/artifacts', ARTIFACTS_PLUGIN_DIR, JSON.parse(readFileSync(path.join(ARTIFACTS_PLUGIN_DIR, 'plugin.json'), 'utf8')), new Set(CORE_ROW_MARKS));
  if (!checked.manifest?.links) throw new Error(`the artifacts plugin's manifest does not check: ${checked.problems.join(' ')}`);
  return { ...checked.manifest, links: checked.manifest.links };
})();

export const artifactKinds: readonly KindManifest[] = artifactsManifest.links.kinds;

/** The pull-requests plugin's folder in the repo, whose manifest and needs-you types the tests read rather than copy. */
const PULL_REQUESTS_PLUGIN_DIR = path.resolve(__dirname, '../bundled/plugins/claude-ui/pull-requests');

/** The pull-requests plugin's manifest, checked as the app checks it, against the row's own marks. */
export const pullRequestsManifest = ((): PluginManifest & { links: LinksPart } => {
  const checked = checkPluginManifest('claude-ui/pull-requests', PULL_REQUESTS_PLUGIN_DIR, JSON.parse(readFileSync(path.join(PULL_REQUESTS_PLUGIN_DIR, 'plugin.json'), 'utf8')), new Set(CORE_ROW_MARKS));
  if (!checked.manifest?.links || checked.notes.length > 0) throw new Error(`the pull-requests plugin's manifest does not check: ${[...checked.problems, ...checked.notes].join(' ')}`);
  return { ...checked.manifest, links: checked.manifest.links };
})();

/** The kinds of link of the plugins the app ships, in the order main reads them: artifacts, then the pull-requests plugin's `pr`. */
export const appPluginKinds = (): readonly KindManifest[] => [...artifactKinds, ...pullRequestsManifest.links.kinds];

/** Give the process the kinds of link main's start-up gives it: those of the plugins the app ships. */
export function registerMainKinds(): void {
  registerAppKinds(appPluginKinds());
}

/** A PR as a test gives it: its number, in `repository` or acme/app, and what the github plugin tells of it, each left out where it tells nothing. */
export interface TestPr {
  n: number;
  repository?: string;
  title?: string;
  role?: string | null;
  settled?: boolean | null;
  state?: FactValue[];
  untold?: string[];
}

/** A PR's key as the github plugin keys it. */
export const prKeyOf = (pr: Pick<TestPr, 'n' | 'repository'>): string => `github.com/${(pr.repository ?? 'acme/app').toLowerCase()}#${pr.n}`;

/** The link the github plugin prints of `pr` for a session, labelled by its number and title as it labels one. */
export function storedPr(pr: TestPr): StoredLink {
  const repository = pr.repository ?? 'acme/app';
  return { kind: 'pr', key: prKeyOf(pr), label: `#${pr.n}${pr.title === undefined ? '' : ` · ${pr.title}`}`, details: [], muted: false, opens: { url: `https://github.com/${repository}/pull/${pr.n}` }, role: null, settled: null };
}

/** What the github plugin tells of `pr`: what it is named by, its facts, and only what the test gives beside them. */
function knownPr(pr: TestPr): KnownLink {
  const repository = pr.repository ?? 'acme/app';
  return {
    names: [String(pr.n), `${repository}#${pr.n}`],
    facts: { state: pr.state ?? [], forge: ['github'] },
    ...(pr.role === undefined ? {} : { role: pr.role }),
    ...(pr.settled === undefined ? {} : { settled: pr.settled }),
    ...(pr.untold === undefined ? {} : { untold: { state: pr.untold } }),
  };
}

/**
 * What main tells of the github plugin: the PRs of each session named, and what it knows of each, as `known` takes it; `problem` where it could not ask.
 * It declares no kind: the pull-requests plugin declares `pr`, whose report goes before it (`prsReports`).
 */
function prsReport(bySession: Readonly<Record<string, readonly TestPr[]>>, problem: string | null = null): PluginLinks {
  const all = Object.values(bySession).flat();
  return pluginReport('claude-ui/github', [], Object.fromEntries(Object.entries(bySession).map(([id, prs]) => [id, prs.map(storedPr)])), { problem, known: { pr: Object.fromEntries(all.map((pr) => [prKeyOf(pr), knownPr(pr)])) } });
}

/** The two reports main gives for the PRs of each session named: the pull-requests plugin's, which declares the kind `pr` and prints no links, then the github plugin's (`prsReport`). */
export function prsReports(bySession: Readonly<Record<string, readonly TestPr[]>>, problem: string | null = null): PluginLinks[] {
  return [pluginReport('claude-ui/pull-requests', pullRequestsManifest.links.kinds, {}), prsReport(bySession, problem)];
}

/**
 * What main tells of the two PR plugins after a run of the github plugin in which GitHub said `statuses`, by each PR's page, of the PRs each session links, by page: its links per session and what it knows of each, by the plugin's own reading (`linksOf`, `knownOf`), with the approvals each repository needs; `problem` where it could not ask.
 * A PR GitHub said nothing of is linked with nothing known of it.
 */
export function githubSaid(bySession: Readonly<Record<string, readonly string[]>>, statuses: Readonly<Record<string, Status>>, more: { problem?: string | null; approvals?: Record<string, number> } = {}): PluginLinks[] {
  const prOf = (url: string): Pr => {
    const pr = prFromUrl(url);
    if (pr === null) throw new Error(`${url} is no PR's page`);
    return pr;
  };
  const approvals = approvalsOf(JSON.stringify(Object.entries(more.approvals ?? {}).map(([repository, count]) => ({ repository, count }))));
  const byKey = new Map(Object.entries(statuses).map(([url, status]) => [keyOf(prOf(url)), status]));
  const sessions = Object.fromEntries(Object.entries(bySession).map(([id, urls]) => [id, linksOf(urls.map(prOf), byKey).map((link): StoredLink => ({ ...link, kind: 'pr', details: link.details ?? [], muted: false, role: null, settled: null }))]));
  const known = Object.fromEntries(
    Object.values(bySession)
      .flat()
      .map(prOf)
      .flatMap((pr) => {
        const status = byKey.get(keyOf(pr));
        return status === undefined ? [] : [[keyOf(pr), knownOf(pr, status, approvals)]];
      }),
  );
  return [pluginReport('claude-ui/pull-requests', pullRequestsManifest.links.kinds, {}), pluginReport('claude-ui/github', [], sessions, { problem: more.problem ?? null, known: { pr: known } })];
}

/** An artifact a session published, as a test gives it. */
export interface TestArtifact {
  url: string;
  title: string;
  seq: number | null;
  source: string;
  at: string;
}

/** A publish of `artifact` as the plugin is handed it. */
const handed = (artifact: TestArtifact, index: number): HandedRecord => ({
  kind: 'tool',
  tool: 'Artifact',
  id: `publish-${index}`,
  at: artifact.at,
  input: { file_path: artifact.source },
  result: { error: false, value: { url: artifact.url, path: artifact.source, title: artifact.title, ...(artifact.seq === null ? {} : { seq: artifact.seq }) }, at: artifact.at },
});

/** A session's artifacts, the one published last first, as the app keeps the links the plugin prints of them. */
export function storedArtifacts(artifacts: readonly TestArtifact[]): StoredLink[] {
  return artifactLinks([...artifacts].reverse().map(handed)).map((link) => ({ kind: 'artifact', details: [], muted: false, role: null, settled: null, ...link }));
}

/** What main tells of the artifacts plugin: its kinds, and the artifacts of each session named, the one published last first. */
export function artifactsReport(bySession: Readonly<Record<string, readonly TestArtifact[]>>): PluginLinks {
  return pluginReport('claude-ui/artifacts', artifactKinds, Object.fromEntries(Object.entries(bySession).map(([id, artifacts]) => [id, storedArtifacts(artifacts)])));
}
