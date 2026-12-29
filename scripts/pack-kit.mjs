import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, globSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

// Packs the plugin kit that `scripts/build-kit.mjs` built, after checking that the pack holds every file it should, and puts the sample plugin and the script that tries it beside it, all in `release/plugin-kit/`.
// It builds nothing itself, so a file taken out of the built package shows here.

const root = path.resolve(import.meta.dirname, '..');
const home = path.join(root, 'release/plugin-kit');
const pkg = path.join(home, 'package');
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const files = (dir) => globSync('**/*', { cwd: path.join(root, dir), withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => path.relative(path.join(root, dir), path.join(entry.parentPath, entry.name)));

for (const old of globSync('*.tgz', { cwd: home })) rmSync(path.join(home, old));
const packed = spawnSync('npm', ['pack', '--json', '--pack-destination', home], { cwd: pkg, encoding: 'utf8' });
if (packed.status !== 0) throw new Error(`npm pack failed: ${packed.stderr}`);
// npm 12 answers an object by the package's name, where npm 11 answers a list.
const [{ filename, files: listed, size, unpackedSize }] = Object.values(JSON.parse(packed.stdout));
const holds = new Set(listed.map((file) => file.path));

/** The files `dir` in the repository holds, as they are named under `to` in the package. */
const under = (dir, to) => files(dir).map((file) => `${to}/${file}`);

/** The files the manifest of the plugin the app ships in `dir` names, as built. */
function ofPlugin(dir) {
  const manifest = json(path.join(root, 'bundled/plugins', dir, 'plugin.json'));
  const panels = (manifest.panels ?? []).flatMap((panel) => {
    const { run } = json(path.join(root, 'bundled/plugins', dir, panel, 'panel.json'));
    return [`${panel}/panel.json`, ...(run === undefined ? [] : [`${panel}/${run}`])];
  });
  const named = [manifest.links?.run, manifest.window?.entry, ...(manifest.window?.styles ?? []), manifest.main?.entry, ...(manifest.needsYou ?? []), ...(manifest.views ?? []), ...panels];
  return ['plugin.json', ...named.filter((file) => file !== undefined)].map((file) => path.posix.normalize(`app/plugins/${dir}/${file}`));
}

/** The files each packed script and type file imports of the package itself, from where it is. */
function imported() {
  return [...holds].filter((file) => /^(dist|types)\/.*\.(js|ts)$/.test(file)).flatMap((file) => {
    const text = readFileSync(path.join(pkg, file), 'utf8');
    return [...text.matchAll(/(?:\bfrom|\bimport|\bimport\(|reference path=)\s*["'](\.[^"']+)["']/g)].map(([, target]) => path.posix.join(path.posix.dirname(file), file.startsWith('types/') ? target.replace(/\.js$/, '.d.ts') : target));
  });
}

const { exports } = json(path.join(pkg, 'package.json'));
const windowFiles = ['index.html', 'plugin-window.html'].flatMap((page) => [page, ...[...readFileSync(path.join(root, 'src/renderer', page), 'utf8').matchAll(/(?:src|href)="\.\/([^"]+)"/g)].map(([, file]) => file)]);
const shipped = globSync('bundled/plugins/*/*/plugin.json', { cwd: root }).map((file) => path.relative('bundled/plugins', path.dirname(file)));
/** What the pack should hold, by what it is for, read from the repository rather than from the build. */
const expected = {
  'what the package is entered by': Object.values(exports).flatMap((entry) => (typeof entry === 'string' ? [entry] : Object.values(entry))).map((file) => file.slice(2)),
  // But the names the app's side answers to (`app.d.ts`), which only the kit's source imports.
  'the types of each file of its source': files('packages/plugin-kit/src').filter((file) => file.endsWith('.ts') && path.basename(file) !== 'app.d.ts').map((file) => `types/${file.replace(/(\.d)?\.ts$/, '.d.ts')}`),
  'what its scripts and types import': imported(),
  "the window": [...windowFiles, 'icon.png'].map((file) => `app/window/${file}`),
  'the stand-in for main and the worker': ['app/stand-in-for-main.js', 'app/worker-entry.cjs'],
  'the plugins the app ships': shipped.flatMap(ofPlugin),
  "the app's needs-you types and views": [...under('bundled/needs-you', 'app/needs-you'), ...under('bundled/views', 'app/views')],
  'the stand-in plugins': under('packages/plugin-kit/src/window/stand-ins', 'app/stand-ins'),
  'what a reader needs': ['package.json', 'README.md', 'CHANGELOG.md', 'LICENSE', 'THIRD-PARTY-NOTICES.md'],
};
const missing = Object.entries(expected).flatMap(([what, names]) => {
  if (names.length === 0) throw new Error(`nothing is expected of ${what}, so this check reads the repository wrongly`);
  return [...new Set(names)].filter((name) => !holds.has(name)).map((name) => `${name} (${what})`);
});
if (missing.length > 0) throw new Error(`the packed kit misses:\n  ${missing.join('\n  ')}`);

// A path of this checkout in the package would work here and nowhere else.
const here = [...holds].filter((file) => readFileSync(path.join(pkg, file), 'latin1').includes(root));
if (here.length > 0) throw new Error(`these packed files name this checkout's folder: ${here.join(', ')}`);

/** The version of `name` this repository has installed, TypeScript's under the name it has here. */
const installed = (name) => json(path.join(root, 'node_modules', name === 'typescript' ? '@typescript/native' : name, 'package.json')).version;

// The sample's tools at the versions this repository checks itself with, so a run fails for the kit and never for a new version of one of them.
const sample = path.join(home, 'sample');
rmSync(sample, { recursive: true, force: true });
cpSync(path.join(root, 'packages/plugin-kit/sample'), sample, { recursive: true });
const sampleFile = path.join(sample, 'acme/todo/package.json');
const sampleManifest = json(sampleFile);
sampleManifest.devDependencies = Object.fromEntries(Object.keys(sampleManifest.devDependencies).map((name) => [name, installed(name)]));
writeFileSync(sampleFile, `${JSON.stringify(sampleManifest, null, 2)}\n`);
cpSync(path.join(root, 'scripts/try-kit.mjs'), path.join(home, 'try-kit.mjs'));
if (!existsSync(path.join(home, filename))) throw new Error(`npm pack wrote no ${filename}`);
console.log(`${path.relative(root, path.join(home, filename))}: ${holds.size} files, ${(size / 1e6).toFixed(1)} MB packed, ${(unpackedSize / 1e6).toFixed(1)} MB unpacked`);
