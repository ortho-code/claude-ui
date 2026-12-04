import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import * as path from 'node:path';
import { log } from '../logs/log';
import { linkKinds } from '../../shared/links/registry';
import { checkPluginManifest } from '../../shared/plugins/manifest';
import { CORE_ROW_MARKS } from '../../shared/views/view';
import type { LoadedPlugin } from './runs';

/** The plugins the app ships, one folder each, built beside main's own folder: this file is `main/plugins/`, so two levels up. */
export const bundledPluginsDir = path.join(__dirname, '..', '..', 'plugins');

/**
 * The ids a plugin's kind cannot take: the kinds of link registered now and the row's own marks, whose ids a section's `hides` shares with the kinds and whose classes a kind's mark would take on.
 * Read before any plugin's kinds are registered.
 */
export function takenKindIds(): Set<string> {
  return new Set([...linkKinds().map((kind) => kind.id), ...CORE_ROW_MARKS]);
}

/**
 * The plugins in `dir` that add links, read synchronously, since main's start-up registers their kinds before anything reads a query.
 * A plugin whose manifest is wrong, or that adds no links, is left out, and the log says why; each one read takes its kinds' ids from those the next may use.
 */
export function loadPlugins(dir: string, taken: ReadonlySet<string>): LoadedPlugin[] {
  let names: string[];
  try {
    names = readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  } catch (error) {
    log('error', 'plugin', `could not list the plugins in ${dir}: ${(error as Error).message}`);
    return [];
  }
  const ids = new Set(taken);
  const loaded: LoadedPlugin[] = [];
  for (const name of names) {
    const plugin = loadPlugin(name, path.join(dir, name), ids);
    if (!plugin) continue;
    for (const kind of plugin.manifest.links.kinds) ids.add(kind.id);
    loaded.push(plugin);
  }
  return loaded;
}

function loadPlugin(name: string, dir: string, taken: ReadonlySet<string>): LoadedPlugin | null {
  let text: string;
  let json: unknown;
  try {
    text = readFileSync(path.join(dir, 'plugin.json'), 'utf8');
    json = JSON.parse(text);
  } catch (error) {
    log('warn', 'plugin', `plugins/${name}/plugin.json could not be read: ${(error as Error).message}`);
    return null;
  }
  const checked = checkPluginManifest(name, dir, json, taken);
  for (const note of checked.notes) log('info', 'plugin', note);
  for (const problem of checked.problems) log('warn', 'plugin', problem);
  const manifest = checked.manifest;
  if (!manifest?.links) return null;
  let script: Buffer;
  try {
    script = readFileSync(path.join(dir, manifest.links.run));
  } catch (error) {
    log('warn', 'plugin', `plugins/${name}/plugin.json: links.run ${manifest.links.run} could not be read: ${(error as Error).message}`);
    return null;
  }
  return { name, dir, manifest: { ...manifest, links: manifest.links }, revision: revisionOf(text, script) };
}

/** What a plugin is now: its manifest's text and its script's bytes, so a change to either hands it every session again. */
export function revisionOf(manifest: string, script: Uint8Array): string {
  return createHash('sha256').update(manifest).update('\0').update(script).digest('hex');
}
