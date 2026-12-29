import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readJsonc } from '../../src/main/config/jsonc';

/**
 * The layers .fallowrc.jsonc draws, each crossed on purpose: a project of empty modules at the paths below, under the system's temporary folder, checked by fallow with the repo's own `boundaries` and nothing else of its config.
 * A crossing comes back as the two layers it joins, `from → to`, so a pattern that misses a spelling, or a zone that takes a file it should not, fails here instead of letting a crossing through.
 */

const root = fileURLToPath(new URL('../../', import.meta.url));

const cases: [file: string, specifier: string, crossing: string | null][] = [
  // Each process's folder against the others.
  ['src/main/x.ts', '../renderer/state/app', 'main → state'],
  ['src/main/x.ts', '../preload/preload', 'main → preload'],
  ['src/main/x.ts', '../shared/types', null],
  ['src/preload/x.ts', '../main/config', 'preload → main'],
  ['src/preload/x.ts', '../renderer/state/app', 'preload → state'],
  ['src/shared/x.ts', '../main/config', 'shared → main'],
  ['src/shared/x.ts', '../renderer/state/app', 'shared → state'],

  // The process rule from every layer of the renderer.
  ['src/renderer/x.ts', '../main/config', 'services → main'],
  ['src/renderer/renderer.ts', '../main/config', 'start → main'],
  ['src/renderer/state/x.ts', '../../main/config', 'state → main'],
  ['src/renderer/panels/x.ts', '../../main/config', 'panels → main'],
  ['src/renderer/panels/tree.ts', '../../main/config', 'tree → main'],
  ['src/renderer/panels/types/x.ts', '../../../main/config', 'types → main'],
  ['src/renderer/panels/types/claude/x.ts', '../../../../main/config', 'claude → main'],
  ['src/renderer/panels/types/sessions/x.ts', '../../../../main/config', 'sessions → main'],

  // A service sits below the panels; the start-up does not.
  ['src/renderer/x.ts', './panels/tree', 'services → tree'],
  ['src/renderer/x.ts', './panels', 'services → panels'],
  ['src/renderer/x.ts', '../renderer/panels/tree', 'services → tree'],
  ['src/renderer/x.ts', './state/app', null],
  ['src/renderer/x.ts', '../shared/panels', null],
  ['src/renderer/renderer.ts', './panels/tree', null],
  ['src/renderer/ui/x.ts', '../panels/tree', 'services → tree'],
  ['src/renderer/dialogs/x.ts', '../panels', 'services → panels'],
  ['src/renderer/rules/x.ts', '../panels/tree', 'services → tree'],
  ['src/renderer/status/x.ts', '../state/app', null],
  ['src/renderer/ui/x.ts', '../../shared/panels', null],
  ['src/renderer/ui/x.ts', '../../main/config', 'services → main'],
  ['src/renderer/window/view-saving.ts', '../panels/tree', null],

  // So does the store.
  ['src/renderer/state/x.ts', '../panels/tree', 'state → tree'],
  ['src/renderer/state/x.ts', '../panels', 'state → panels'],
  ['src/renderer/state/x.ts', '../../shared/panels', null],

  // Only the tree places the panel types.
  ['src/renderer/panels/x.ts', './types/command', 'panels → types'],
  ['src/renderer/panels/x.ts', './types', 'panels → types'],
  ['src/renderer/panels/x.ts', './contract', null],
  ['src/renderer/panels/tree.ts', './types/sessions', null],

  // The two built-ins apart, however the other's folder is spelled.
  ['src/renderer/panels/types/claude/x.ts', '../sessions/list', 'claude → sessions'],
  ['src/renderer/panels/types/claude/x.ts', '../sessions', 'claude → sessions'],
  ['src/renderer/panels/types/claude/x.ts', '../../types/sessions/list', 'claude → sessions'],
  ['src/renderer/panels/types/claude/history/x.ts', '../../sessions/list', 'claude → sessions'],
  ['src/renderer/panels/types/claude/history/x.ts', '../../../types/sessions/list', 'claude → sessions'],
  ['src/renderer/panels/types/claude/x.ts', '../../../../renderer/panels/types/sessions/list', 'claude → sessions'],
  ['src/renderer/panels/types/claude/x.ts', '../../contract', null],
  ['src/renderer/panels/types/claude/x.ts', '../../../state/app', null],
  ['src/renderer/panels/types/claude/x.ts', '../../../state/sessions', null],
  ['src/renderer/panels/types/claude/x.ts', '../../../rules/sessions', null],
  ['src/renderer/panels/types/claude/history/x.ts', '../../../../rules/session-list', null],
  ['src/renderer/panels/types/sessions/x.ts', '../claude/asks', 'sessions → claude'],
  ['src/renderer/panels/types/sessions/x.ts', '../claude', 'sessions → claude'],
  ['src/renderer/panels/types/sessions/x.ts', '../../types/claude/asks', 'sessions → claude'],
  ['src/renderer/panels/types/sessions/x.ts', '../../contract', null],
  ['src/renderer/panels/types/sessions/x.ts', '../../../state/claude', null],
  ['src/renderer/panels/types/sessions/x.ts', '../../../rules/claude', null],

  // A kind of link is the start-ups' to import, never the app's own code's.
  ['src/main/main.ts', '../kinds/index', null],
  ['src/main/x.ts', '../kinds/index', 'main → kinds'],
  ['src/shared/x.ts', '../kinds/github/kind', 'shared → kinds'],
  ['src/renderer/renderer.ts', '../kinds/window', null],
  ['src/renderer/x.ts', '../kinds/window', 'services → kinds'],
  ['src/renderer/state/x.ts', '../../kinds/github/window', 'state → kinds'],
  ['src/renderer/panels/types/sessions/x.ts', '../../../../kinds/github/window', 'sessions → kinds'],
  ['src/kinds/github/x.ts', '../../shared/links/link', null],
  ['src/kinds/github/x.ts', '../../renderer/status/pr-status', null],
  ['src/kinds/github/x.ts', '../../renderer/panels/types/sessions/rows', 'kinds → sessions'],
  ['src/kinds/github/x.ts', '../../main/sessions/pr-status', 'kinds → main'],

  // A bundled plugin reaches the contract and its own folder, and nothing else of the app.
  ['bundled/plugins/claude-ui/artifacts/x.ts', '../../../../packages/plugin-kit/src/contract', null],
  ['bundled/plugins/claude-ui/artifacts/x.ts', './artifacts', null],
  ['bundled/plugins/claude-ui/artifacts/x.ts', '../../../../src/shared/plugins/manifest', 'plugins → shared'],
  ['bundled/plugins/claude-ui/artifacts/x.ts', '../../../../src/shared/spots', 'plugins → shared'],
  ['bundled/plugins/claude-ui/artifacts/x.ts', '../../../../src/main/plugins/runs', 'plugins → main'],
  ['bundled/plugins/claude-ui/artifacts/x.ts', '../../../../src/renderer/ui/svg', 'plugins → services'],
  ['packages/plugin-kit/src/contract.ts', '../../../src/shared/helpers/icons', 'plugin-contract → shared'],
  ['src/main/x.ts', '../../bundled/plugins/claude-ui/artifacts/artifacts', 'main → plugins'],
  // The types of what window code is handed are the kit's own: the window builds against them, main has no use for them, and they reach nothing of the app.
  ['bundled/plugins/claude-ui/artifacts/x.ts', '../../../../packages/plugin-kit/src/app/index', null],
  ['src/renderer/x.ts', '../../packages/plugin-kit/src/app/index', null],
  ['src/renderer/panels/x.ts', '../../../packages/plugin-kit/src/app/index', null],
  ['src/main/x.ts', '../../packages/plugin-kit/src/app/index', 'main → plugin-window-api'],
  ['src/shared/x.ts', '../../packages/plugin-kit/src/app/index', 'shared → plugin-window-api'],
  ['packages/plugin-kit/src/app/x.ts', '../diff', null],
  ['packages/plugin-kit/src/app/x.ts', '../../../../src/renderer/ui/menu', 'plugin-window-api → services'],
  // The helpers window code bundles are the kit's own too: the store and the panels run them as well, main and the shared code do not, and they reach nothing of the app.
  ['src/renderer/state/x.ts', '../../../packages/plugin-kit/src/app/helpers/index', null],
  ['src/renderer/panels/x.ts', '../../../packages/plugin-kit/src/app/helpers/experimental', null],
  ['src/shared/x.ts', '../../packages/plugin-kit/src/app/helpers/index', 'shared → plugin-window-kit'],
  ['src/main/x.ts', '../../packages/plugin-kit/src/app/helpers/index', 'main → plugin-window-kit'],
  ['packages/plugin-kit/src/app/helpers/x.ts', '../panel', null],
  ['packages/plugin-kit/src/app/helpers/x.ts', '../../../../../src/renderer/state/app', 'plugin-window-kit → state'],
  ['packages/plugin-kit/src/app/helpers/x.ts', '../../../../../src/shared/types', 'plugin-window-kit → shared'],
  // The helpers main code bundles are the kit's own too: main runs them as well, no other layer of the app does, and they reach nothing of the app.
  ['src/main/x.ts', '../../packages/plugin-kit/src/main/internal', null],
  ['src/shared/x.ts', '../../packages/plugin-kit/src/main/index', 'shared → plugin-main-kit'],
  ['src/renderer/x.ts', '../../packages/plugin-kit/src/main/index', 'services → plugin-main-kit'],
  ['packages/plugin-kit/src/main/x.ts', '../diff', null],
  ['packages/plugin-kit/src/main/x.ts', '../../../../src/main/logs/log', 'plugin-main-kit → main'],
  ['packages/plugin-kit/src/main/x.ts', '../../../../src/shared/types', 'plugin-main-kit → shared'],
  // A plugin's tests reach the plugins, the contract, the test kit and the kit's window and main parts, and nothing else of the app; the plugin's own code does not reach the test kit, nor does the app reach a plugin's tests.
  ['bundled/plugins/claude-ui/artifacts/test/x.test.ts', '../../../../../packages/plugin-kit/src/app/index', null],
  ['bundled/plugins/claude-ui/artifacts/test/x.test.ts', '../../../../../packages/plugin-kit/src/main/index', null],
  ['bundled/plugins/claude-ui/artifacts/test/x.test.ts', '../artifacts', null],
  ['bundled/plugins/claude-ui/artifacts/test/x.test.ts', '../../../../../packages/plugin-kit/src/contract', null],
  ['bundled/plugins/claude-ui/artifacts/test/x.test.ts', '../../../../../packages/plugin-kit/src/testing/index', null],
  ['bundled/plugins/claude-ui/artifacts/test/x.test.ts', '../../../../../src/shared/plugins/manifest', 'plugin-tests → shared'],
  ['bundled/plugins/claude-ui/artifacts/test/x.test.ts', '../../../../../src/main/plugins/runs', 'plugin-tests → main'],
  ['bundled/plugins/claude-ui/artifacts/x.ts', '../../../../packages/plugin-kit/src/testing/index', 'plugins → plugin-test-kit'],
  ['packages/plugin-kit/src/testing/index.ts', './interface', null],
  ['packages/plugin-kit/src/window/x.ts', './experimental-interface', null],
  ['packages/plugin-kit/src/window/x.ts', '../../../../src/shared/plugins/manifest', 'plugin-test-kit → shared'],
  ['packages/plugin-kit/src/testing/x.ts', '../../../../src/main/plugins/read', 'plugin-test-kit → main'],
  ['packages/plugin-kit/src/window/x.ts', '../../../../src/renderer/ui/menu', 'plugin-test-kit → services'],
  ['src/shared/x.ts', '../../packages/plugin-kit/src/testing/index', 'shared → plugin-test-kit'],
  // The kit's own file, which gives a plugin the contract by the package's name, reaches the contract alone.
  ['bundled/plugins/claude-ui/artifacts/x.ts', '../../../../packages/plugin-kit/src/index', null],
  ['packages/plugin-kit/src/index.ts', './contract', null],
  ['packages/plugin-kit/src/index.ts', '../../../src/shared/types', 'plugin-contract → shared'],
  ['src/main/x.ts', '../../bundled/plugins/claude-ui/artifacts/test/x.test', 'main → plugin-tests'],
  ['src/shared/x.ts', '../../packages/plugin-kit/src/index', null],
];

/** Where each case's import sits: a file of its own for the `x.ts` stand-ins, and a line each in a file the zones name. */
const files = cases.map(([file], index) => (posix.basename(file) === 'x.ts' ? posix.join(posix.dirname(file), `x${index}.ts`) : file));
const placed = files.map((file, index) => ({ file, line: files.slice(0, index).filter((earlier) => earlier === file).length + 1 }));

/** The module an import reaches: the folder's index where the repo has that folder, else a file of that name. */
function target(file: string, specifier: string): string {
  const resolved = posix.normalize(posix.join(posix.dirname(file), specifier));
  const folder = join(root, resolved);
  return existsSync(folder) && statSync(folder).isDirectory() ? `${resolved}/index.ts` : `${resolved}.ts`;
}

let project = '';
const crossings = new Map<string, string>();
let unplaced: unknown[] = [];

beforeAll(() => {
  project = mkdtempSync(join(tmpdir(), 'claude-ui-layers-'));
  const read = readJsonc(readFileSync(join(root, '.fallowrc.jsonc'), 'utf8'));
  if (!read.ok) throw new Error(`.fallowrc.jsonc: ${read.error}`);
  const { boundaries } = read.json as { boundaries: unknown };
  writeFileSync(join(project, 'package.json'), '{ "name": "layers", "private": true }\n');
  writeFileSync(join(project, '.fallowrc.json'), JSON.stringify({ boundaries }));
  const write = (file: string, text: string): void => {
    mkdirSync(dirname(join(project, file)), { recursive: true });
    writeFileSync(join(project, file), text);
  };
  for (const [file, specifier] of cases) write(target(file, specifier), 'export {};\n');
  const lines = new Map<string, string[]>();
  cases.forEach(([, specifier], index) => {
    const { file } = placed[index];
    lines.set(file, [...(lines.get(file) ?? []), `import '${specifier}';`]);
  });
  for (const [file, imports] of lines) write(file, `${imports.join('\n')}\n`);
  const run = spawnSync(createRequire(import.meta.url).resolve('fallow/bin/fallow'),['architecture', '--boundaries', '--root', project, '--format', 'json'], { cwd: root, encoding: 'utf8' });
  const report = JSON.parse(run.stdout) as { boundary_violations: { from_path: string; line: number; from_zone: string; to_zone: string }[]; boundary_coverage_violations: unknown[] };
  unplaced = report.boundary_coverage_violations;
  for (const violation of report.boundary_violations) crossings.set(`${violation.from_path}:${violation.line}`, `${violation.from_zone} → ${violation.to_zone}`);
});

afterAll(() => {
  if (project) rmSync(project, { recursive: true, force: true });
});

describe('the layers', () => {
  it('place every module the cases make', () => {
    expect(unplaced).toEqual([]);
  });

  it.each(cases.map((entry, index) => [...entry, index] as const))('%s importing %s crosses %s', (_file, _specifier, crossing, index) => {
    const { file, line } = placed[index];
    expect(crossings.get(`${file}:${line}`) ?? null).toBe(crossing);
  });
});
