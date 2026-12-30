import path from 'node:path';
import type { FactValue } from '@ortho-code/claude-ui-plugin-kit';
import { readPlugin, type PluginRead, type RunResult } from '@ortho-code/claude-ui-plugin-kit/testing';

/**
 * A stand-in forge, `acme/forge`, that links PRs of the kind this plugin declares and says their state, so this plugin's needs-you types are checked on the facts any forge gives, with no forge's own reading of them.
 * It is never run: a check writes what a run of it printed (`forgeSaid`).
 */
const FORGE_DIR = path.resolve(__dirname, 'fixtures/acme/forge');

/** This plugin and the stand-in forge, as the app reads them. */
export async function readWithForge(): Promise<{ pullRequests: PluginRead; forge: PluginRead }> {
  const forge = await readPlugin(FORGE_DIR);
  if (forge.problems.length > 0 || forge.notes.length > 0) throw new Error(`the stand-in forge does not read: ${[...forge.problems, ...forge.notes].join(' ')}`);
  return { pullRequests: await readPlugin(path.resolve(__dirname, '..')), forge };
}

/** A PR as the forge tells of it: your role on it and its state. */
export interface ForgePr {
  role: 'own' | 'reviewing' | 'other';
  state: FactValue[];
}

/** This plugin's kind, by its full name. */
export const PR = 'claude-ui/pull-requests/pr';

/** The key the forge gives PR `n`. */
export const forgeKey = (n: number): string => `forge.acme.test/acme/app#${n}`;

/** A run of the forge in which each session links the PRs it names, by number, and it says `prs` of each, by number, labelling each `#n`. */
export function forgeSaid(bySession: Readonly<Record<string, readonly number[]>>, prs: Readonly<Record<number, ForgePr>>): RunResult {
  const links = Object.fromEntries(Object.entries(bySession).map(([id, numbers]) => [id, numbers.map((n) => ({ kind: PR, key: forgeKey(n), label: `#${n}`, details: [], muted: false, opens: { url: `https://forge.acme.test/acme/app/pull/${n}` }, role: null, settled: null }))]));
  const known = Object.fromEntries(Object.entries(prs).map(([n, pr]) => [forgeKey(Number(n)), { role: pr.role, names: [n], facts: { state: pr.state } }]));
  return { links, known: { [PR]: known }, problem: null, next: null };
}
