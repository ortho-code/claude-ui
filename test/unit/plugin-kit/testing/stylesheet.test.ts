import { readdirSync, readFileSync, statSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { stylesheetProblems } from '../../../../packages/plugin-kit/src/testing/stylesheet';

const root = path.resolve(__dirname, '../../../..');

/** Every `.css` file under `dir`. */
function stylesheets(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    if (entry === 'node_modules') return [];
    if (statSync(full).isDirectory()) return stylesheets(full);
    return entry.endsWith('.css') ? [full] : [];
  });
}

describe('stylesheetProblems', () => {
  it('names a colour written out, in hex or as a function, and a font family not given by a token, by its line', () => {
    expect(stylesheetProblems('.a {\n  color: #fff;\n  background: rgb(0 0 0);\n  font-family: Fira Code;\n}')).toEqual([
      "line 2: #fff is a colour written out; draw with a token, the app's or one of the plugin's own.",
      "line 3: rgb(…) is a colour written out; draw with a token, the app's or one of the plugin's own.",
      'line 4: font-family Fira Code is a font written out; draw with a token, such as var(--font-mono).',
    ]);
  });

  it('takes an id in a selector and a url to one, and refuses a colour in capitals and a font after a token', () => {
    expect(stylesheetProblems('#fff-panel {\n  fill: url(#abc);\n}')).toEqual([]);
    expect(stylesheetProblems('.a {\n  color: RGB(0 0 0);\n  font-family: var(--font-mono), monospace;\n}')).toHaveLength(2);
  });

  it('takes a font family from elsewhere by a CSS-wide keyword', () => {
    expect(stylesheetProblems('.a {\n  font-family: inherit;\n}')).toEqual([]);
  });

  it('takes tokens, colour-mix over tokens, and anything in a comment', () => {
    expect(stylesheetProblems('/* was #fff */\n.a {\n  color: var(--text);\n  background: color-mix(in srgb, var(--accent) 20%, transparent);\n  font-family: var(--font-mono);\n}')).toEqual([]);
  });
});

describe('every stylesheet of a plugin', () => {
  it('draws only in tokens, the shipped plugins’ and the fixtures’ alike', () => {
    const sheets = [...stylesheets(path.join(root, 'bundled/plugins')), ...stylesheets(path.join(root, 'test/fixtures/plugins'))];
    expect(sheets.map((sheet) => path.relative(root, sheet))).toContain('test/fixtures/plugins/acme/notepad/window.css');
    expect(sheets.flatMap((sheet) => stylesheetProblems(readFileSync(sheet, 'utf8')).map((problem) => `${path.relative(root, sheet)}: ${problem}`))).toEqual([]);
  });
});
