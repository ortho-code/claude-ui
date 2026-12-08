import { existsSync, globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readJsonc } from '../../src/main/config/jsonc';

// Every plugin the app ships is a project of its own: what a project needs beside its code, and, for one with a script, its own tsconfig on the plugin kit's base, which fallow's type-aware analysis lists, since it takes no glob.

const root = path.resolve(import.meta.dirname, '../..');
const plugins = globSync('bundled/plugins/*/*/plugin.json', { cwd: root }).map((file) => path.dirname(file));
const KIT_BASE = '../../../../packages/plugin-kit/tsconfig.plugin.json';

const json = (file: string): Record<string, unknown> => JSON.parse(readFileSync(path.join(root, file), 'utf8')) as Record<string, unknown>;

const hasScript = (dir: string): boolean => (json(path.join(dir, 'plugin.json')) as { links?: { run?: string } }).links?.run !== undefined;
const withScript = plugins.filter(hasScript);
const withoutScript = plugins.filter((dir) => !hasScript(dir));

const fallowProjects =(): string[] => {
  const read = readJsonc(readFileSync(path.join(root, '.fallowrc.jsonc'), 'utf8'));
  if (!read.ok) throw new Error(`.fallowrc.jsonc: ${read.error}`);
  return (read.json as { typeAware: { projects: string[] } }).typeAware.projects;
};

describe('a plugin the app ships', () => {
  it('is found, so the cases below check something', () => {
    expect(plugins.length).toBeGreaterThan(0);
  });

  it.each(plugins)('%s has a licence, a readme and a changelog', (dir) => {
    expect(['LICENSE', 'README.md', 'CHANGELOG.md'].filter((file) => !existsSync(path.join(root, dir, file)))).toEqual([]);
  });

  it.each(plugins)('%s has a package.json named @<vendor>/<name>, with a version and the MIT licence', (dir) => {
    const [vendor, name] = dir.split(path.sep).slice(-2);
    const pkg = json(path.join(dir, 'package.json'));
    expect({ name: pkg.name, license: pkg.license, private: pkg.private }).toEqual({ name: `@${vendor}/${name}`, license: 'MIT', private: true });
    expect(pkg.version).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it.each(withScript)('%s, with a script, has its own tsconfig on the plugin kit base, which fallow lists', (dir) => {
    const tsconfig = path.join(dir, 'tsconfig.json');
    expect(json(tsconfig).extends).toBe(KIT_BASE);
    expect(fallowProjects()).toContain(tsconfig);
  });

  it.each(withoutScript)('%s, without a script, has no tsconfig, which would have nothing to check', (dir) => {
    expect(existsSync(path.join(root, dir, 'tsconfig.json'))).toBe(false);
  });
});
