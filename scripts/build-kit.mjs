import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, globSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

// Builds the plugin kit's package into `release/plugin-kit/package/`, from the kit's source and what `npm run build` wrote, which it needs first.
// `scripts/pack-kit.mjs` checks what is in it and packs it.

const root = path.resolve(import.meta.dirname, '..');
const kit = path.join(root, 'packages/plugin-kit');
const out = path.join(root, 'release/plugin-kit/package');
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const manifest = json(path.join(kit, 'package.json'));

rmSync(out, { recursive: true, force: true });
mkdirSync(path.join(out, 'app'), { recursive: true });

/** The kit's entries by the name each is built as: `./src/app/helpers/index.ts` is `app/helpers/index`. */
const entries = Object.fromEntries(Object.values(manifest.exports).map((source) => [source.replace(/^\.\/src\/|\.ts$/g, ''), path.join(kit, source)]));

const kitCode = await build({
  absWorkingDir: root,
  entryPoints: entries,
  bundle: true,
  // One build for every entry, its shared modules in files of their own, so the window part knows a plugin the testing part read.
  splitting: true,
  format: 'esm',
  platform: 'node',
  target: 'node22',
  // The ES module of a dependency before its CommonJS, whose `require` an ES module has not.
  mainFields: ['module', 'main'],
  outdir: path.join(out, 'dist'),
  external: Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies }),
  alias: { '#app/files': path.join(root, 'test/plugin-kit/package-files.ts') },
  // The window draws its stylesheets from its own built one; the code a check runs on Node imports them for that alone.
  loader: { '.css': 'empty' },
  metafile: true,
  logLevel: 'warning',
});

const standIn = await build({
  absWorkingDir: root,
  entryPoints: ['test/renderer/support/install.ts'],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  outfile: path.join(out, 'app/stand-in-for-main.js'),
  metafile: true,
  logLevel: 'warning',
});

const types = spawnSync('npx', ['tsc', '-p', path.join(kit, 'tsconfig.kit.json'), '--noEmit', 'false', '--declaration', '--emitDeclarationOnly', '--outDir', path.join(out, 'types')], { cwd: root, stdio: 'inherit' });
if (types.status !== 0) process.exit(types.status ?? 1);
// A declaration file is read by the compiler and written by nobody.
cpSync(path.join(kit, 'src/app/css.d.ts'), path.join(out, 'types/app/css.d.ts'));
// The compiler leads the reference to it back to the source.
const appTypes = path.join(out, 'types/app/index.d.ts');
writeFileSync(appTypes, readFileSync(appTypes, 'utf8').replace(/(<reference path=")[^"]*(css\.d\.ts")/, '$1./$2'));

const copy = (from, to, filter) => cpSync(path.join(root, from), path.join(out, to), { recursive: true, filter });
// By name, since the folder keeps files of older builds.
for (const file of ['index.html', 'plugin-window.html', 'icon.png', 'renderer.js', 'renderer.css', 'plugin-window.js', 'plugin-window.css']) copy(`dist/renderer/${file}`, `app/window/${file}`);
copy('dist/plugins', 'app/plugins', (file) => !file.endsWith('.map'));
copy('dist/main/plugins/worker-entry.js', 'app/worker-entry.cjs');
copy('bundled/needs-you', 'app/needs-you');
copy('bundled/views', 'app/views');
copy('packages/plugin-kit/src/window/stand-ins', 'app/stand-ins');
for (const file of ['CHANGELOG.md', 'LICENSE']) copy(`packages/plugin-kit/${file}`, file);
// Its links lead to files beside it here, which the package has not.
const onGitHub = `${manifest.repository.url.replace(/^git\+|\.git$/g, '')}/blob/main/`;
const readme = readFileSync(path.join(kit, 'README.md'), 'utf8');
writeFileSync(path.join(out, 'README.md'), readme.replace(/\]\((?!https?:|#)([^)]+)\)/g, (_, target) => `](${onGitHub}${path.posix.join(manifest.repository.directory, target)})`));

// The base a plugin's own tsconfig extends, without the paths that lead to the kit's source here: outside, its name leads to the package.
const base = json(path.join(kit, 'tsconfig.plugin.json'));
delete base.compilerOptions.paths;
const written = (file, value) => writeFileSync(path.join(out, file), `${JSON.stringify(value, null, 2)}\n`);
written('tsconfig.plugin.json', base);

const contract = readFileSync(path.join(kit, 'src/contract.ts'), 'utf8');
const constant = (name) => {
  const value = new RegExp(`^export const ${name} = (\\d+);$`, 'm').exec(contract)?.[1];
  if (value === undefined) throw new Error(`${name} is not in contract.ts as this script reads it`);
  return value;
};
written('package.json', {
  ...manifest,
  type: 'module',
  exports: {
    ...Object.fromEntries(Object.entries(manifest.exports).map(([name, source]) => {
      const built = source.replace(/^\.\/src\/|\.ts$/g, '');
      return [name, { types: `./types/${built}.d.ts`, default: `./dist/${built}.js` }];
    })),
    './tsconfig.plugin.json': './tsconfig.plugin.json',
  },
  // The app this was built from, whose window and rules it carries, and the window API that app has.
  claudeUi: { app: json(path.join(root, 'package.json')).version, windowApi: `${constant('WINDOW_API')}.${constant('WINDOW_API_MINOR')}` },
});

/** The files the package's built code was made of: the two builds above, and the maps `npm run build` wrote beside its own. */
const sources = [
  ...Object.keys(kitCode.metafile.inputs),
  ...Object.keys(standIn.metafile.inputs),
  ...['dist/renderer/renderer', 'dist/renderer/plugin-window'].flatMap((bundle) => ['js', 'css'].map((kind) => `${bundle}.${kind}.map`)).concat(globSync('dist/plugins/**/*.map', { cwd: root }), 'dist/main/plugins/worker-entry.js.map').flatMap((map) => json(path.join(root, map)).sources),
];

/** The licence text of a package that ships none, from what its `package.json` and README say. */
const WITHOUT_A_LICENCE_FILE = { 'air-datepicker': 'MIT; the package says "Air Datepicker is MIT licensed." in its README and carries no licence text.' };

/** What the licence of `name`, a package built into the kit, asks to be passed on. */
function noticeOf(name) {
  const dir = path.join(root, 'node_modules', name);
  const { version, license } = json(path.join(dir, 'package.json'));
  const file = readdirSync(dir).find((each) => /^licen[cs]e/i.test(each));
  const text = file === undefined ? WITHOUT_A_LICENCE_FILE[name] : readFileSync(path.join(dir, file), 'utf8').trim();
  if (text === undefined) throw new Error(`${name} is built into the kit and has no licence file: say what its licence is in scripts/build-kit.mjs`);
  return `## ${name} ${version}${license === undefined ? '' : ` (${license})`}\n\n${text}\n`;
}

// The last `node_modules/` of a path, where a package holds another.
const bundled = [...new Set(sources.flatMap((source) => /.*node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(source)?.[1] ?? []))].sort();
writeFileSync(path.join(out, 'THIRD-PARTY-NOTICES.md'), `# Third-party notices\n\nThe packages built into this one, each with its licence.\n\n${bundled.map(noticeOf).join('\n')}`);
if (!existsSync(path.join(out, 'dist/index.js'))) throw new Error('the kit was not built');
