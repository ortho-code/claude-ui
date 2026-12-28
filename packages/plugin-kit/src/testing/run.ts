import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { buildSync } from 'esbuild';
import { checkLinksOutput } from '../../../../src/main/plugins/output';
import { stderrLines } from '../../../../src/main/plugins/stderr';
import { readControl, type NextRun } from '../../../../src/shared/helpers/control-file';
import { optionEnv, optionValues } from '../../../../src/shared/options';
import { PANEL_CONTROL_VARIABLE } from '../../../../src/shared/panels';
import { PLUGIN_DATA_VARIABLE, PLUGIN_RECORDS_VARIABLE, PLUGIN_VERSION, type HandedRecord, type HeldLink, type KnownLink, type RecordsFile } from '@claude-ui/plugin-kit';
import { PLUGIN_INTERVAL } from '../../../../src/shared/plugins/manifest';
import type { StoredLink } from '../../../../src/shared/plugins/stored-link';
import type { PluginRead } from './read';

/** What a run of a plugin is handed: each session's records, the links a panel's row held a session to, and its options as the settings would give them. */
export interface RunInput {
  sessions: Record<string, HandedRecord[]>;
  held?: Record<string, HeldLink[]>;
  options?: Record<string, unknown>;
  /** The plugins it requires, as read, whose kinds it adds links to. */
  requires?: readonly PluginRead[];
  /** Its data folder, kept between runs; a new one for each run without. */
  data?: string;
  /** More variables for the script, such as a stand-in for a program it runs. */
  env?: Record<string, string>;
}

/** What the app keeps of a run: the links it printed by session, what it knows of them, why it cannot tell, and when it runs next; or why the app refuses the whole output. */
export type RunResult = { links: Record<string, StoredLink[]>; known: Record<string, Record<string, KnownLink | null>>; problem: string | null; next: NextRun } | { refused: string };

/** A run as `runPlugin` gives it: what the app keeps of it, and the lines the app's log gets of what it wrote on stderr. */
export type PluginRun = RunResult & { log: string[] };

/**
 * Run the plugin's script once, as the app runs it: its `links.ts` bundled with what it imports, handed `input` as a full run, and what it prints checked by the app's own rules against the kinds it declares and adds to.
 */
export function runPlugin(plugin: PluginRead, dir: string, input: RunInput): PluginRun {
  const links = plugin.manifest?.links;
  if (!links?.run) throw new Error('the plugin has no script to run');
  const work = mkdtempSync(path.join(tmpdir(), 'claude-ui-plugin-run-'));
  const script = path.join(work, 'links.js');
  buildSync({ entryPoints: [path.join(dir, links.run.replace(/\.js$/, '.ts'))], bundle: true, platform: 'node', format: 'cjs', outfile: script, logLevel: 'silent' });
  const data = input.data ?? path.join(work, 'data');
  mkdirSync(data, { recursive: true });
  const records: RecordsFile = { version: PLUGIN_VERSION, full: true, sessions: input.sessions, held: input.held ?? {} };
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
