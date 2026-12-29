import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { linesBreaking, tracked } from './tracked';

/**
 * A plugin is "in use" or "not in use" to people, and "not working" where something keeps it out; "in force" is the code's own word, for its names, its comments and `docs/architecture/`.
 * Read here is what people see: the text in the app's code, the guide and the contract; `CHANGELOG.md` is left out, since a released version's notes stay as they went out.
 */
const IN_FORCE = /\b(in|into|out of) force\b/i;

/** Each text a script holds that says it, and not its comments or its names. */
function saidIn(file: string, text: string): string[] {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const found: string[] = [];
  const visit = (node: ts.Node): void => {
    if ((ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)) && IN_FORCE.test(node.text)) found.push(`${file}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}: ${node.text.trim()}`);
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

describe('what people read of a plugin', () => {
  it('says "in use", never "in force"', () => {
    const code = tracked(/^(src|bundled)\/(?!.*\/test\/).*\.(ts|mjs)$/);
    const docs = tracked(/^(README|UPGRADING|docs\/(guide\/.*|plugins|panel-types|commands)|bundled\/.*)\.md$/);
    expect(code.length).toBeGreaterThan(0);
    expect(docs.length).toBeGreaterThan(0);
    expect([...code.flatMap(({ file, text }) => saidIn(file, text)), ...docs.flatMap(({ file, text }) => linesBreaking(file, text, (line) => IN_FORCE.test(line)))]).toEqual([]);
  });

  it('is found in a text and in a template, and not in a comment or a name', () => {
    expect(saidIn('a.ts', "// in force\nconst inForce = 'x is not in force';\nconst b = `${inForce} is out of force`;\n")).toEqual(['a.ts:2: x is not in force', 'a.ts:3: is out of force']);
  });
});
