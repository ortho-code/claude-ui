// Runs a command in the folder of every plugin the app ships, `bundled/plugins/<vendor>/<name>/`, one after the other, and stops at the first that fails, with its exit code.
// It is run as `node scripts/each-plugin.mjs [--having <file>] <command> [args…]`.
// `--having` runs it only in the plugins whose folder holds that file, such as `tsconfig.json`, which a plugin without a script of its own has none of.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../bundled/plugins');
let args = process.argv.slice(2);
let having = null;
if (args[0] === '--having') [, having, ...args] = args;
const [command, ...rest] = args;
if (command === undefined || having === undefined) {
  console.error('Usage: node scripts/each-plugin.mjs [--having <file>] <command> [args…]');
  process.exit(2);
}
const folders = (dir) => readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => path.join(dir, entry.name));
for (const plugin of folders(root).flatMap(folders)) {
  if (having !== null && !existsSync(path.join(plugin, having))) continue;
  console.log(`${path.relative(root, plugin)}: ${[command, ...rest].join(' ')}`);
  const run = spawnSync(command, rest, { cwd: plugin, stdio: 'inherit' });
  if (run.status !== 0) process.exit(run.status ?? 1);
}
