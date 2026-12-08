import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { linesBreaking, root, tracked } from './tracked';

/**
 * The app's own tests and the plugin kit know none of the plugins the app ships: each is a project of its own, whose behaviour its own tests hold, and the app's tests drive a plugin's part through the tickets fixture.
 * A test names a shipped plugin by its `<vendor>/<name>`, in a path too, or gives one of its needs-you types or a kind of link it declares as a string or in a query, only where it is listed below, with why.
 */
const KEPT: Readonly<Record<string, string>> = {
  'test/unit/boundaries.test.ts': "pins the layer rule on the shipped plugins' own paths",
  'test/unit/main/status/marks.test.ts': 'reads, and writes for, the marks a version that kept PRs in the app wrote',
  'test/unit/main/sessions/meta.test.ts': 'reads the meta a version that kept PRs in the app wrote',
  'test/unit/main/window/ui-state.test.ts': 'reads the window state a version that kept PRs in the app wrote',
  'test/unit/main/config/settings.test.ts': 'reads the settings a version that kept PRs in the app wrote',
  'test/unit/renderer/panels/types/list-doc.test.ts': "a list panel's row names its PR in a field of the list contract",
  'test/renderer/panels/types/list/sessions.spec.ts': "a list panel's row names its PR in a field of the list contract, which holds a session to it",
};

/** What gives a shipped plugin away: its name as `<vendor>/<name>`, also within its folder's path, and as a string a needs-you type of its or a kind of link it declares, which a query names in `has:` and in a field. */
function shippedPatterns(): RegExp[] {
  const bundled = join(root, 'bundled/plugins');
  return readdirSync(bundled).flatMap((vendor) =>
    readdirSync(join(bundled, vendor)).flatMap((name) => {
      const dir = join(bundled, vendor, name);
      const manifest = JSON.parse(readFileSync(join(dir, 'plugin.json'), 'utf8')) as { links?: { kinds?: { id: string }[] } };
      const kinds = (manifest.links?.kinds ?? []).map((kind) => kind.id);
      const types = (existsSync(join(dir, 'needs-you')) ? readdirSync(join(dir, 'needs-you'), { withFileTypes: true }) : []).flatMap((entry) => (entry.isFile() && entry.name.endsWith('.jsonc') ? [entry.name.slice(0, -'.jsonc'.length)] : []));
      const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return [
        new RegExp(`\\b${escape(`${vendor}/${name}`)}\\b`),
        ...types.map((type) => new RegExp(`['"\`]${escape(type)}['"\`]`)),
        ...kinds.flatMap((kind) => [new RegExp(`['"\`]${escape(kind)}['"\`]`), new RegExp(`\\bhas:${escape(kind)}\\b`), new RegExp(`\\b${escape(kind)}\\.\\w+:`)]),
      ];
    }),
  );
}

/** Each line of a file that names a shipped plugin by `patterns`. */
function naming(patterns: readonly RegExp[], file: string, text: string): string[] {
  return linesBreaking(file, text, (line) => patterns.some((pattern) => pattern.test(line)));
}

describe('the shipped plugins', () => {
  const patterns = shippedPatterns();

  it("are named by none of the app's tests and not by the plugin kit, but where listed", () => {
    // This file reads the names it looks for from the plugins' folders.
    const files = tracked(/^(test|packages)\/.*\.(ts|mjs|js|json|jsonc)$/).filter(({ file }) => !(file in KEPT) && file !== 'test/text/shipped-plugins.test.ts');
    expect(files.flatMap(({ file, text }) => naming(patterns, file, text))).toEqual([]);
  });

  it('where listed, are still named, so a listed file that no longer needs it leaves the list', () => {
    const listed = tracked(/^test\/.*\.ts$/).filter(({ file }) => file in KEPT);
    expect(listed.filter(({ file, text }) => naming(patterns, file, text).length === 0).map(({ file }) => file)).toEqual([]);
    expect(listed.map(({ file }) => file).sort()).toEqual(Object.keys(KEPT).sort());
  });

  it('what counts as naming one, and what does not', () => {
    expect(naming(patterns, 'a.ts', "plugins: { 'claude-ui/github': {} }")).toHaveLength(1);
    expect(naming(patterns, 'a.ts', "import { x } from '../bundled/plugins/claude-ui/artifacts/artifacts';")).toHaveLength(1);
    expect(naming(patterns, 'a.ts', "{ type: 'pr.merged', at }")).toHaveLength(1);
    expect(naming(patterns, 'a.ts', "{ kind: 'pr', key }")).toHaveLength(1);
    expect(naming(patterns, 'a.ts', "fill('has:artifact')")).toHaveLength(1);
    expect(naming(patterns, 'a.ts', "query('pr.state:merged')")).toHaveLength(1);
    expect(naming(patterns, 'a.ts', "path.join(dir, 'pr.jsonl')")).toEqual([]);
    expect(naming(patterns, 'a.ts', "{ kind: 'ticket', key: 'T-7' }")).toEqual([]);
  });
});
