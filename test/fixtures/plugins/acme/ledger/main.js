// The ledger's main-side code, written as a person's own would be: it uses what only Node gives, and all a host holds.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { setTimeout } from 'node:timers';

export function activate(host) {
  const file = path.join(host.plugin.data, 'ledger.txt');
  const { handle } = host.window;
  handle('write', (line) => appendFileSync(file, `${line}\n`));
  handle('lines', () => (existsSync(file) ? readFileSync(file, 'utf8').trimEnd().split('\n') : []));
  handle('variable', (name) => process.env[name] ?? null);
  handle('keepBase', (repoRoot, ref) => host.bases.keep(repoRoot, null, ref));
  handle('bases', (repoRoot) => host.bases.kept(repoRoot));
  handle('totals', (counts) => new Map([...counts].map(([name, seen]) => [name, new Set(seen).size])));
  handle('log', (level, message) => host.log(level, message));
  handle('crash', () => {
    setTimeout(() => {
      throw new Error('the ledger is torn');
    });
    return new Promise(() => undefined);
  });
}
