import { readFileSync } from 'node:fs';
import path from 'node:path';
import { CORE_ROW_MARKS } from '../src/shared/views/view';
import type { KindManifest, LinksPart, PluginManifest } from '../src/shared/plugins/contract';
import { checkPluginManifest } from '../src/shared/plugins/manifest';
import type { PluginLinks, StoredLink } from '../src/shared/plugins/stored-link';

/** A kind of link as a checked manifest gives it, called `id` throughout, with no pill, `has:`, settling, words, roles or fields unless `more` gives them. */
export const kindManifest = (id: string, more: Partial<KindManifest> = {}): KindManifest => ({ id, icon: 'check', one: id, many: `${id}s`, how: 'here', menu: `${id}s`, has: null, pill: null, inTooltip: false, settles: null, words: false, roles: [], fields: [], standing: [], waitsOn: {}, page: { scripts: [], styles: [], fonts: [] }, ...more });

/** What main tells of a plugin: its kinds, its links by session, and nothing known of them beyond, unless `more` gives it. */
export const pluginReport = (plugin: string, kinds: readonly KindManifest[], sessions: Readonly<Record<string, readonly StoredLink[]>>, more: Partial<PluginLinks> = {}): PluginLinks => ({ plugin, kinds, sessions, known: {}, problem: null, ...more });

/** The manifest of the plugin `name` in `dir`, checked as the app checks one, against the row's own marks; a manifest the check refuses or notes anything of throws, saying what. */
export function checkedManifest(name: string, dir: string): PluginManifest & { links: LinksPart } {
  const checked = checkPluginManifest(name, dir, JSON.parse(readFileSync(path.join(dir, 'plugin.json'), 'utf8')), new Set(CORE_ROW_MARKS));
  if (!checked.manifest?.links || checked.notes.length > 0) throw new Error(`${name}'s manifest does not check: ${[...checked.problems, ...checked.notes].join(' ')}`);
  return { ...checked.manifest, links: checked.manifest.links };
}
