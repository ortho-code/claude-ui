import { spawnSync } from 'node:child_process';
import { cpSync, globSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

// Tries the packed plugin kit as somebody outside this repository uses it: the sample plugin copied to a new folder, the pack installed there, and the sample type-checked, built and tested.
// `scripts/pack-kit.mjs` puts this beside the pack and the sample, and it reads nothing else, so it runs the same where there is no checkout; `--install-browser` also installs the browser the window checks run in.

const home = import.meta.dirname;
const [pack] = globSync('*.tgz', { cwd: home });
if (pack === undefined) throw new Error(`no packed kit in ${home}: run scripts/pack-kit.mjs first`);

const folder = realpathSync(mkdtempSync(path.join(tmpdir(), 'claude-ui-plugin-kit-')));
const plugin = path.join(folder, 'acme/todo');

function run(command, ...args) {
  console.log(`\n${command} ${args.join(' ')}`);
  const { status, error } = spawnSync(command, args, { cwd: plugin, stdio: 'inherit' });
  if (error) throw error;
  if (status !== 0) throw new Error(`${command} ${args.join(' ')} exited ${String(status)}`);
}

try {
  cpSync(path.join(home, 'sample'), folder, { recursive: true });
  run('npm', 'install', '--no-audit', '--no-fund', path.join(home, pack));
  // A link would lead back to where the kit was built, and what the package misses would be found there.
  const kit = realpathSync(path.join(plugin, 'node_modules/@ortho-code/claude-ui-plugin-kit'));
  if (!kit.startsWith(plugin + path.sep)) throw new Error(`the kit was installed as a link to ${kit}`);
  if (process.argv.includes('--install-browser')) run('npx', 'playwright', 'install', '--with-deps', '--only-shell', 'chromium');
  run('npm', 'run', 'check');
  console.log('\nThe packed kit works outside the repository.');
} finally {
  rmSync(folder, { recursive: true, force: true });
}
