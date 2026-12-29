import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { linesBreaking, root, tracked } from './tracked';

/**
 * The app's own tests and the plugin kit know none of the plugins the app ships: each is a project of its own, whose behaviour its own tests hold, and the app's tests drive a plugin's part through the tickets fixture.
 * A test names a shipped plugin by its `<vendor>/<name>`, in a path too, or gives one of its needs-you categories or types or a kind of link it declares as a string or in a query, only where it is listed below, with why.
 */
const KEPT: Readonly<Record<string, string>> = {
  'test/unit/boundaries.test.ts': "pins the layer rule on the shipped plugins' own paths",
  'test/unit/main/status/marks.test.ts': 'reads the marks a version that kept PRs in the app wrote',
  'test/unit/main/sessions/meta.test.ts': 'reads the meta a version that kept PRs in the app wrote',
  'test/unit/main/window/ui-state.test.ts': 'reads the window state a version that kept PRs, notes and pins in the app wrote',
  'test/unit/main/config/settings.test.ts': 'reads the settings a version that kept PRs, or the views, in the app wrote',
  'test/unit/renderer/panels/types/list-doc.test.ts': "a list panel's row names its PR in a field of the list contract",
  'test/unit/plugins/views/views.ts': "reads the views plugin's views, which the app's own code draws, for the checks of how it draws them, with the pins and set-aside plugins they name switched off",
  'test/renderer/panels/types/list/sessions.spec.ts': "a list panel's row names its PR in a field of the list contract, which holds a session to it",
  'test/renderer/panels/types/list/snapshot.spec.ts': "the sessions file's setAside, a field of the list contract until its next version, is read from the set-aside plugin's part",
  'test/renderer/support/fixture.ts': "names the Editor and the history, whose main code the window's checks play",
  'test/renderer/support/bridge.ts': "plays the Editor's and the history's main code for the window's checks, typed by their calls",
  'test/renderer/panels/layout/notes.spec.ts': "checks that a layout entry of the Explorer's old type is read as its new one",
  'test/renderer/panels/types/claude/drawer-rail.spec.ts': "opens files in the Editor as it ships, through its own checks' helpers",
  'test/renderer/panels/types/claude/drawer-full-screen.spec.ts': "opens files in the Editor as it ships, through its own checks' helpers",
  'test/renderer/panels/types/claude/tab-bar/press.spec.ts': "opens files in the Editor as it ships, through its own checks' helpers",
  'test/renderer/panels/types/sessions/list/plugin-links.spec.ts': "checks a link's file opening in the Editor as it ships, with its own checks' locators",
  'test/renderer/styles/snapshot.spec.ts': "captures the Explorer's look among the window's, as it ships",
  'test/renderer/support/boot.ts': "serves the Editor's, the Explorer's, the history's and the tabs plugin's built folders in every window check and hands the tabs plugin the open tabs a check arranges",
  'test/renderer/plugins/editor-load.spec.ts': "checks that the Editor's window code is not loaded as the window starts",
  'test/renderer/plugins/transcript-reader.spec.ts': "switches the history off, so a plugin's transcript reader can take its place",
  'test/renderer/panels/types/sessions/reshaped.spec.ts': "hides the tabs plugin's Close tab by its name, as the leave place's items are hidden",
  'packages/plugin-kit/src/layout.ts': "gives the names of the app's icons, two of them the same word as a kind of link",
  'test/renderer/plugins/shipped-order.spec.ts': "loads the groups, parents, pins, notes and set-aside plugins beside the tabs plugin, to check their items sit where each names its place among the others' and the app's",
};

/**
 * The app's own code knows none of the plugins it ships either, since each is written against what any plugin is handed and can be switched off or replaced (docs/principles.md).
 * A file under `src/` names one, as a test would, only where it is listed below, with why: each reads what an older build wrote, or stands in for a plugin until a feature it serves becomes one.
 */
const KEPT_IN_APP: Readonly<Record<string, string>> = {
  'src/main/config/settings.ts': "moves the github plugin's, set aside's, the parents plugin's and the tabs plugin's settings and the names of the note, the pin, the older-copy mark, set aside, the groups, the pieces of work and Close tab out of where an older build kept them, once, and names the groups plugin's grouping and the parents plugin's nesting in the help of the settings `grouping` and `nesting`, their defaults",
  'src/main/plugins/groups-move.ts': 'moves the groups out of meta.json, once',
  'src/main/plugins/parents-move.ts': 'moves the pieces of work out of meta.json, once',
  'src/main/plugins/tabs-move.ts': 'moves the open tabs, where each project returns to and the fold out of meta.json, once',
  'src/shared/plugins/tabs.ts': "the tabs plugin's name and its Close tab's, for the moves of what an older build kept",
  'src/shared/plugins/groups.ts': "the groups plugin's name, for the moves of what an older build kept",
  'src/shared/plugins/parents.ts': "the parents plugin's name, for the moves of what an older build kept",
  'src/shared/plugins/groupings.ts': "the groups plugin's grouping, the default of the setting `grouping`, so the list draws your groups without one",
  'src/shared/plugins/nestings.ts': "the parents plugin's nesting, the default of the setting `nesting`, so a view that nests draws your pieces of work without one",
  'src/main/plugins/editor-move.ts': "moves the Editor's picks out of meta.json, once",
  'src/main/plugins/notes-move.ts': 'moves the notes out of meta.json, once',
  'src/main/plugins/pins-move.ts': 'moves the pins out of meta.json, once',
  'src/main/plugins/set-aside-move.ts': 'moves the sessions set aside out of meta.json, once',
  'src/shared/plugins/set-aside.ts': "the set-aside plugin's name, for the moves of what an older build kept and the list contract's setAside, kept until its next version",
  'src/shared/plugins/pins.ts': "the pins plugin's name, for the moves of what an older build kept",
  'src/shared/plugins/history.ts': "the history plugin's name, for the moves of what an older build kept",
  'src/shared/plugins/notes.ts': "the notes plugin's name, for the moves of what an older build kept",
  'src/main/sessions/meta-store.ts': 'reads the PRs an older build linked each session to',
  'src/main/status/stored-marks.ts': 'reads the needs-you reasons an older build wrote by the PR types',
  'src/renderer/dialogs/settings/sections.ts': "Settings' help gives a shipped view, a PR type and the pins plugin's field as what the reader has to name",
  'src/renderer/panels/gone-types.ts': "reads a layout entry of the Explorer's old type as its new one",
  'src/renderer/panels/types/list-doc.ts': "reads a list panel's row naming its PR in a field of its own, until a later release",
  'src/renderer/panels/types/list-shape.ts': "reads a list panel's row naming its PR in a field of its own, until a later release",
  'src/shared/links/pull-request.ts': "the PR kind, for what an older build wrote and the list contract's PR field",
  'src/shared/query/stored-filter.ts': "reads an older stored filter's pills",
  'src/shared/views/moved.ts': "reads the views by the bare ids they had before the views plugin carried them",
};

/** An import of the names the app keeps of the groups and the parents plugins. */
const MOVES_IMPORT = /from '.*\/shared\/plugins\/(groups|parents)'/;

/** What gives a shipped plugin away: its name as `<vendor>/<name>`, also within its folder's path, and as a string a needs-you category or type of its, each named by its file, or a kind of link it declares, which a query names in `has:` and in a field. */
function shippedPatterns(): RegExp[] {
  const bundled = join(root, 'bundled/plugins');
  return readdirSync(bundled).flatMap((vendor) =>
    readdirSync(join(bundled, vendor)).flatMap((name) => {
      const dir = join(bundled, vendor, name);
      const manifest = JSON.parse(readFileSync(join(dir, 'plugin.json'), 'utf8')) as { links?: { kinds?: { id: string }[] }; needsYou?: string[] };
      const kinds = (manifest.links?.kinds ?? []).map((kind) => kind.id);
      const needsYou = (manifest.needsYou ?? []).map((file) => basename(file, '.jsonc'));
      const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return [
        new RegExp(`\\b${escape(`${vendor}/${name}`)}\\b`),
        ...needsYou.map((id) => new RegExp(`['"\`]${escape(id)}['"\`]`)),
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

  it('are named by no window check through the names the app keeps for its moves of groups and pieces of work', () => {
    // A check of the window takes a grouping and a nesting from the kit's stand-in plugins, so the plugins' names coming in as constants would tie it to them unseen.
    const files = tracked(/^test\/(renderer|perf|plugin-kit)\/.*\.ts$/);
    expect(files.flatMap(({ file, text }) => linesBreaking(file, text, (line) => MOVES_IMPORT.test(line)))).toEqual([]);
    expect(MOVES_IMPORT.test("import { PARENTS } from '../../../src/shared/plugins/parents';")).toBe(true);
    expect(MOVES_IMPORT.test("import type { SessionGrouping } from '../../../src/shared/plugins/groupings';")).toBe(false);
  });

  it('where listed, are still named, so a listed file that no longer needs it leaves the list', () => {
    const listed = tracked(/^(test|packages)\/.*\.ts$/).filter(({ file }) => file in KEPT);
    expect(listed.filter(({ file, text }) => naming(patterns, file, text).length === 0).map(({ file }) => file)).toEqual([]);
    expect(listed.map(({ file }) => file).sort()).toEqual(Object.keys(KEPT).sort());
  });

  it("are named by none of the app's own code, but where listed", () => {
    const files = tracked(/^src\/.*\.(ts|mjs|js|json|jsonc|css|html)$/).filter(({ file }) => !(file in KEPT_IN_APP));
    expect(files.flatMap(({ file, text }) => naming(patterns, file, text))).toEqual([]);
  });

  it("where listed in the app's own code, are still named, so a listed file that no longer needs it leaves the list", () => {
    const listed = tracked(/^src\//).filter(({ file }) => file in KEPT_IN_APP);
    expect(listed.filter(({ file, text }) => naming(patterns, file, text).length === 0).map(({ file }) => file)).toEqual([]);
    expect(listed.map(({ file }) => file).sort()).toEqual(Object.keys(KEPT_IN_APP).sort());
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
