import type { ViewFile } from '../views/view';
import type { NeedsYouFile } from '../status/needs-you';
import type { KindManifest, PluginManifest } from '@ortho-code/claude-ui-plugin-kit';
import { panelTypeName } from './manifest';
import type { PluginAbout } from './settings';

/** A plugin as its files give it, whether or not it is in force. */
export interface PluginFiles {
  name: string;
  manifest: PluginManifest;
  needsYou: readonly NeedsYouFile[];
  views: readonly ViewFile[];
}

/** What a plugin says of itself and what its files add to the app; `kinds` are the kinds of link every plugin read declares, which name those it adds links to. */
export const pluginAbout = (plugin: PluginFiles, kinds: readonly KindManifest[]): PluginAbout => ({
  version: plugin.manifest.version,
  description: plugin.manifest.description,
  author: plugin.manifest.author,
  adds: addsOf(plugin, kinds),
  requires: plugin.manifest.requires,
});

/** What a plugin's files add, each in a few words; what its code adds as it runs is not in them. */
function addsOf({ name, manifest, needsYou, views }: PluginFiles, kinds: readonly KindManifest[]): string[] {
  const linked = [...(manifest.links?.kinds ?? []), ...kinds.filter((kind) => manifest.links?.adds.includes(kind.id))];
  const reasons = needsYou.filter((file) => textIn(file.json, 'kind') === 'type').length;
  const opened = [...(manifest.opens?.file.length ? ['files'] : []), ...(manifest.opens?.page ? ['pages'] : [])];
  return [
    ...[...new Set(linked.map((kind) => kind.many))].map((many) => `links to ${many}`),
    ...(reasons === 0 ? [] : [reasons === 1 ? 'a reason a session needs you' : `${reasons} reasons a session needs you`]),
    ...named('category', 'categories', needsYou.filter((file) => textIn(file.json, 'kind') === 'category').map((file) => textIn(file.json, 'label'))),
    ...named('view', 'views', views.map((file) => textIn(file.json, 'name'))),
    ...named('panel type', 'panel types', manifest.panels.map((entry) => `${name}/${panelTypeName(entry, name)}`)),
    ...(opened.length === 0 ? [] : [`an opener of ${opened.join(' and ')}`]),
    ...manifest.groupings.map((grouping) => `a grouping by ${grouping.words}`),
    ...manifest.nestings.map((nesting) => `a nesting of ${nesting.words}`),
  ];
}

/** The things of one sort by name, "the views Now and Recent"; one a file gives no name is left out, as its mistake is said elsewhere. */
function named(one: string, many: string, names: readonly (string | null)[]): string[] {
  const known = names.filter((each) => each !== null);
  if (known.length < 2) return known.map((each) => `the ${one} ${each}`);
  return [`the ${many} ${known.slice(0, -1).join(', ')} and ${known.at(-1)}`];
}

/** The text a file gives `field`, or null, since a plugin's files are read here before they are checked. */
function textIn(json: unknown, field: string): string | null {
  const value: unknown = typeof json === 'object' && json !== null ? (json as Record<string, unknown>)[field] : null;
  return typeof value === 'string' ? value : null;
}
