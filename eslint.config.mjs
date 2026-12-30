import js from '@eslint/js';
import vitest from '@vitest/eslint-plugin';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import { globSync } from 'node:fs';
import tseslint from 'typescript-eslint';

// Each shipped plugin with a script of its own is a project with its own tsconfig; `parserOptions.project` takes no glob, so they are listed here.
const PLUGIN_PROJECTS = globSync('bundled/plugins/*/*/tsconfig.json', { cwd: import.meta.dirname }).map((file) => `./${file}`);

const OPENS_A_TAB = {
  group: ['**/claude/terminals', '**/claude/asks'],
  importNames: ['activateTab', 'createTab', 'buildTab', 'startTab', 'jumpToSession'],
  message: 'Open a session through the openSession ask, which shows its project first; only the terminal area reaches its tabs directly.',
};
const WRITES_THE_PROJECT = {
  group: ['**/state/project'],
  importNames: ['setProjectOnShow'],
  message: 'Choose a project through the selectProject ask, which moves the terminal area with it; only the switcher writes the project on show.',
};

// A plugin's own tests, in its folder so it is a whole thing with them, held to the tests' limits rather than the app code's.
const PLUGIN_TESTS = 'bundled/plugins/*/*/test/**/*.ts';
/** An import leaving a shipped plugin's folder from a file `depth` folders inside it, or one naming a folder and then climbing out of it. */
const PLUGIN_LEAVES = (depth) => `^(?:\\.\\./){${depth + 1},}|(?:^|/)[^./][^/]*/\\.\\.(?:/|$)`;
const PLUGIN_TESTS_IMPORT = "A plugin's tests import their own plugin, and the plugin kit by its package name, whose testing and window parts are '@ortho-code/claude-ui-plugin-kit/testing', '@ortho-code/claude-ui-plugin-kit/window' and '@ortho-code/claude-ui-plugin-kit/window/experimental', and nothing else of the app.";

export default defineConfig(
  // test-results/ is Playwright's output, which a run of the window's checks deletes at its start, so a lint walking the tree beside one failed on the folder gone under it.
  // The plugin kit's sample is a project outside this one, whose kit is the packed one: `npm run test:kit` type-checks it where it is installed.
  // .claude/worktrees/ holds other checkouts of this repository, each linted in its own checkout; read from here, their work in progress failed this checkout's lint.
  { ignores: ['dist/', 'release/', 'test-results/', 'packages/plugin-kit/sample/', '.claude/worktrees/'] },
  js.configs.recommended,
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.main.json', './tsconfig.renderer.json', ...PLUGIN_PROJECTS, './packages/plugin-kit/tsconfig.kit.json', './tsconfig.test.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // Off because they fight how this code is written rather than catch mistakes in it: shorthand arrows returning void, `!` where the lines just before guarantee a value, records used as maps, deliberate no-ops, `match` without a `g`.
      '@typescript-eslint/no-confusing-void-expression': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/no-dynamic-delete': 'off',
      '@typescript-eslint/no-empty-function': 'off',
      '@typescript-eslint/prefer-regexp-exec': 'off',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      // An empty string falls through to the next choice on purpose wherever `||` meets a string here.
      '@typescript-eslint/prefer-nullish-coalescing': ['error', { ignorePrimitives: { string: true } }],
      '@typescript-eslint/consistent-type-imports': ['error', { disallowTypeAnnotations: false }],
      '@typescript-eslint/no-import-type-side-effects': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': ['error', { considerDefaultExhaustiveForUnions: true }],
      '@typescript-eslint/explicit-function-return-type': ['error', { allowExpressions: true, allowTypedFunctionExpressions: true }],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
    },
  },
  // A file past this many lines of code is split along the areas it serves, or says at its top why it belongs together (`eslint-disable max-lines -- <why>`), so growing past it is a choice someone wrote down rather than drift (decision 0203).
  { files: ['src/**/*.ts', 'bundled/plugins/**/*.ts'], ignores: [PLUGIN_TESTS], rules: { 'max-lines': ['error', { max: 400, skipBlankLines: true, skipComments: true }] } },
  // A function past this many lines of code is split along the steps it takes, or says above it why it belongs together (`eslint-disable-next-line max-lines-per-function -- <why>`); tests are left out, since a `describe` holds all its tests in one function (decision 0207).
  { files: ['src/**/*.ts', 'bundled/plugins/**/*.ts'], ignores: [PLUGIN_TESTS], rules: { 'max-lines-per-function': ['error', { max: 80, skipBlankLines: true, skipComments: true }] } },
  { files: ['test/**/*.ts', PLUGIN_TESTS], rules: { 'max-lines': ['error', { max: 700, skipBlankLines: true, skipComments: true }] } },
  // Main is built into one file, so a module's own folder is not where it is at run time: a path to a built file is named in built-files.ts, and host-entry.ts, a file of its own, finds the worker beside it.
  { files: ['src/**/*.ts'], ignores: ['src/main/built-files.ts', 'src/main/plugins/host-entry.ts'], rules: { 'no-restricted-globals': ['error', { name: '__dirname', message: 'Name the built file in src/main/built-files.ts: main is built into one file, so a module does not run from its own folder.' }] } },
  // A session is opened one way, through the `openSession` ask, which shows its project and then its tab (decision 0308): only the terminal area reaches its tabs directly, and only the switcher writes the project on show, so no surface can open a tab without its project.
  // A file matching a later block takes that block's list instead of this one, so each later block repeats the restriction it still owes.
  { files: ['src/**/*.ts'], rules: { 'no-restricted-imports': ['error', { patterns: [OPENS_A_TAB, WRITES_THE_PROJECT] }] } },
  { files: ['src/renderer/panels/types/claude/**/*.ts'], rules: { 'no-restricted-imports': ['error', { patterns: [WRITES_THE_PROJECT] }] } },
  { files: ['src/renderer/panels/types/sessions/switcher.ts'], rules: { 'no-restricted-imports': ['error', { patterns: [OPENS_A_TAB] }] } },
  // A plugin reaches its own folder and the plugin kit by its package name, as a plugin from outside the app would: its script the contract alone, its tests the kit's testing and window parts too.
  // fallow's layers are one glob for every plugin, so they cannot hold a plugin to its own folder; this holds for any plugin folder, a relative import going no higher than the plugin's own folder from each depth of its tests.
  { files: ['bundled/plugins/*/*/*.ts'], rules: { 'no-restricted-imports': ['error', { patterns: [{ group: ['../*', '**/src/**', '**/packages/**', '@ortho-code/claude-ui-plugin-kit/*', '!@ortho-code/claude-ui-plugin-kit/app', '!@ortho-code/claude-ui-plugin-kit/app/helpers', '!@ortho-code/claude-ui-plugin-kit/app/helpers/experimental', '!@ortho-code/claude-ui-plugin-kit/main', '!@ortho-code/claude-ui-plugin-kit/main/experimental'], message: "A plugin's code imports its own folder, '@ortho-code/claude-ui-plugin-kit', '@ortho-code/claude-ui-plugin-kit/app', '…/app/helpers', '…/app/helpers/experimental', '…/main' and '…/main/experimental' alone." }] }] } },
  // A plugin's code in folders of its own is held as its root files are, and none climbs out of the plugin's folder.
  ...[1, 2].map((depth) => ({ files: [`bundled/plugins/*/*/${'*/'.repeat(depth)}*.ts`], ignores: ['bundled/plugins/*/*/test/**'], rules: { 'no-restricted-imports': ['error', { patterns: [{ group: ['**/src/**', '**/packages/**', '@ortho-code/claude-ui-plugin-kit/*', '!@ortho-code/claude-ui-plugin-kit/app', '!@ortho-code/claude-ui-plugin-kit/app/helpers', '!@ortho-code/claude-ui-plugin-kit/app/helpers/experimental', '!@ortho-code/claude-ui-plugin-kit/main', '!@ortho-code/claude-ui-plugin-kit/main/experimental'], message: "A plugin's code imports its own folder, '@ortho-code/claude-ui-plugin-kit', '@ortho-code/claude-ui-plugin-kit/app', '…/app/helpers', '…/app/helpers/experimental', '…/main' and '…/main/experimental' alone." }, { regex: PLUGIN_LEAVES(depth), message: "A plugin's code imports its own folder and the plugin kit alone." }] }] } })),
  { files: [PLUGIN_TESTS], rules: { 'no-restricted-imports': ['error', { patterns: [{ group: ['../../*', '**/src/**', '**/packages/**', '@ortho-code/claude-ui-plugin-kit/internal', '@ortho-code/claude-ui-plugin-kit/testing/*', '@ortho-code/claude-ui-plugin-kit/window/*', '!@ortho-code/claude-ui-plugin-kit/window/experimental'], message: PLUGIN_TESTS_IMPORT }] }] } },
  { files: ['bundled/plugins/*/*/test/*/**/*.ts'], rules: { 'no-restricted-imports': ['error', { patterns: [{ group: ['../../../*', '**/src/**', '**/packages/**', '@ortho-code/claude-ui-plugin-kit/internal', '@ortho-code/claude-ui-plugin-kit/testing/*', '@ortho-code/claude-ui-plugin-kit/window/*', '!@ortho-code/claude-ui-plugin-kit/window/experimental'], message: PLUGIN_TESTS_IMPORT }] }] } },
  {
    files: ['**/*.test.ts'],
    extends: [vitest.configs.recommended],
    rules: {
      // Mocks: `require` is all a hoisted factory can use, fakes mirror async APIs without awaiting, and stand-in classes are empty.
      '@typescript-eslint/no-require-imports': 'off',
      '@typescript-eslint/require-await': 'off',
      '@typescript-eslint/no-extraneous-class': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/explicit-function-return-type': 'off',
    },
  },
  {
    files: ['**/*.mjs'],
    languageOptions: { globals: globals.node },
  },
);
