import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { buildSync } from 'esbuild';
import { checkLinksOutput } from '../../../src/main/plugins/output';
import { stderrLines } from '../../../src/main/plugins/stderr';
import { readControl } from '../../../src/shared/helpers/control-file';
import { optionEnv, optionValues } from '../../../src/shared/options';
import { PANEL_CONTROL_VARIABLE } from '../../../src/shared/panels';
import { PLUGIN_DATA_VARIABLE, PLUGIN_RECORDS_VARIABLE, LINKS_FORMAT, type RecordsFile } from '@ortho-code/claude-ui-plugin-kit';
import { PLUGIN_INTERVAL } from '../../../src/shared/plugins/manifest';
import type { PluginRead, PluginRun, RunInput } from '../../../packages/plugin-kit/src/testing/interface';

/** The script `run` names in the plugin's folder `dir`, or the TypeScript of the same name beside it, so a test runs the source rather than an older build of it. */
function scriptIn(dir: string, run: string): string {
  const source = path.join(dir, run.replace(/\.m?js$/, '.ts'));
  return existsSync(source) ? source : path.join(dir, run);
}

/** The kit's `runPlugin`: the script bundled and run by this Node, and what it prints checked by main's own rules. */
export function runPlugin(plugin: PluginRead, input: RunInput): PluginRun {
  const work = mkdtempSync(path.join(tmpdir(), 'claude-ui-plugin-run-'));
  try {
    return runIn(work, plugin, input);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/** One run with its bundle, its records and, unless the input names one, its data folder in `work`. */
function runIn(work: string, plugin: PluginRead, input: RunInput): PluginRun {
  const links = plugin.manifest?.links;
  if (!links?.run) throw new Error('the plugin has no script to run');
  // An `.mjs` runs as an ES module, as the app runs it, so it may await at its top.
  const module = links.run.endsWith('.mjs');
  const script = path.join(work, module ? 'links.mjs' : 'links.js');
  buildSync({ entryPoints: [scriptIn(plugin.dir, links.run)], bundle: true, platform: 'node', format: module ? 'esm' : 'cjs', outfile: script, logLevel: 'silent' });
  const data = input.data ?? path.join(work, 'data');
  mkdirSync(data, { recursive: true });
  const records: RecordsFile = { format: LINKS_FORMAT, full: true, sessions: input.sessions, held: input.held ?? {} };
  const recordsFile = path.join(work, 'records.json');
  writeFileSync(recordsFile, JSON.stringify(records));
  const control = path.join(work, 'control');
  writeFileSync(control, '');
  const env = { ...process.env, ...optionEnv(optionValues(plugin.manifest!.options, input.options ?? {})), [PLUGIN_RECORDS_VARIABLE]: recordsFile, [PLUGIN_DATA_VARIABLE]: data, [PANEL_CONTROL_VARIABLE]: control, ...input.env };
  const run = spawnSync(process.execPath, [script], { env, encoding: 'utf8', timeout: 60_000 });
  const log = stderrLines(run.stderr);
  if (run.status !== 0) return { refused: `the script exited ${String(run.status)}: ${run.stderr}`, log };
  const added = (input.requires ?? []).flatMap((required) => required.manifest?.links?.kinds ?? []).filter((kind) => links.adds.includes(kind.id));
  const checked = checkLinksOutput(run.stdout, [...links.kinds, ...added]);
  if ('refused' in checked) return { ...checked, log };
  return { links: checked.sessions, known: checked.known, problem: checked.problem, next: readControl(readFileSync(control, 'utf8'), PLUGIN_INTERVAL).next, log };
}
