import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { readPlugin, runPlugin } from '../../../../packages/plugin-kit/src/testing';

let root: string;
let dir: string;
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'claude-ui-kit-run-'));
  dir = path.join(root, 'acme', 'pages');
  mkdirSync(dir, { recursive: true });
  const kind = { id: 'page', icon: 'note', one: 'page', many: 'pages', how: 'written', menu: 'Pages' };
  writeFileSync(path.join(dir, 'plugin.json'), JSON.stringify({ format: 1, version: '1.0.0', title: 'Pages', links: { run: 'links.js', kinds: [kind] } }));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** A script that links session `s1` to one page with the key `key`. */
const script = (key: string): string => `console.log(JSON.stringify({ format: 1, sessions: { s1: [{ kind: 'acme/pages/page', key: '${key}', label: 'A page', opens: { url: 'https://pages.acme.test/' } }] }, known: {} }));`;

const linked = async (): Promise<string[] | string> => {
  const plugin = await readPlugin(dir);
  expect(plugin.problems).toEqual([]);
  const run = runPlugin(plugin, { sessions: {} });
  return 'refused' in run ? run.refused : run.links.s1.map((link) => link.key);
};

it('runs the script of a plugin written in JavaScript', async () => {
  writeFileSync(path.join(dir, 'links.js'), script('from-js'));
  expect(await linked()).toEqual(['from-js']);
});

it('runs the TypeScript beside a script built from it, so a test never runs an older build', async () => {
  writeFileSync(path.join(dir, 'links.js'), script('from-js'));
  writeFileSync(path.join(dir, 'links.ts'), `const key: string = 'x';\n${script('from-ts')}`);
  expect(await linked()).toEqual(['from-ts']);
});

it('runs a script written as an ES module, `.mjs`, as one, and the TypeScript beside it where there is one', async () => {
  const manifest = path.join(dir, 'plugin.json');
  writeFileSync(manifest, readFileSync(manifest, 'utf8').replace('links.js', 'links.mjs'));
  writeFileSync(path.join(dir, 'links.mjs'), `await Promise.resolve();\n${script('from-mjs')}`);
  expect(await linked()).toEqual(['from-mjs']);
  writeFileSync(path.join(dir, 'links.ts'), `await Promise.resolve();\n${script('from-ts')}`);
  expect(await linked()).toEqual(['from-ts']);
});
