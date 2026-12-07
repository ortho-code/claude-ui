import { readFileSync } from 'node:fs';
import path from 'node:path';
import { registerAppKinds } from '../src/kinds';
import { PR } from '../src/kinds/github/kind';
import { artifactLinks } from '../bundled/plugins/claude-ui/artifacts/artifacts';
import { CORE_ROW_MARKS } from '../src/shared/views/view';
import type { HandedRecord, KindManifest, LinksPart, PluginManifest } from '../src/shared/plugins/contract';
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
  const checked = checkPluginManifest('claude-ui/artifacts', ARTIFACTS_PLUGIN_DIR, JSON.parse(readFileSync(path.join(ARTIFACTS_PLUGIN_DIR, 'plugin.json'), 'utf8')), new Set([PR, ...CORE_ROW_MARKS]));
  if (!checked.manifest?.links) throw new Error(`the artifacts plugin's manifest does not check: ${checked.problems.join(' ')}`);
  return { ...checked.manifest, links: checked.manifest.links };
})();

export const artifactKinds: readonly KindManifest[] = artifactsManifest.links.kinds;

/** The pull-requests plugin's folder in the repo, whose manifest and needs-you types the tests read rather than copy. */
export const PULL_REQUESTS_PLUGIN_DIR = path.resolve(__dirname, '../bundled/plugins/claude-ui/pull-requests');

/** The pull-requests plugin's manifest, checked as the app checks it, against the row's own marks: it declares the kind `pr`, which the app's own kind holds until the plugin is put in force. */
export const pullRequestsManifest = ((): PluginManifest & { links: LinksPart } => {
  const checked = checkPluginManifest('claude-ui/pull-requests', PULL_REQUESTS_PLUGIN_DIR, JSON.parse(readFileSync(path.join(PULL_REQUESTS_PLUGIN_DIR, 'plugin.json'), 'utf8')), new Set(CORE_ROW_MARKS));
  if (!checked.manifest?.links || checked.notes.length > 0) throw new Error(`the pull-requests plugin's manifest does not check: ${[...checked.problems, ...checked.notes].join(' ')}`);
  return { ...checked.manifest, links: checked.manifest.links };
})();

/** Give the process the kinds of link main's start-up gives it: the app's, then the bundled plugin's. */
export function registerMainKinds(): void {
  registerAppKinds(artifactKinds);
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
