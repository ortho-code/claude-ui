import { readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

// docs/plugins.md names the window API to whoever writes a plugin, and the types below are what the app hands one: a name in one and not in the other is the drift this holds shut.

const root = path.resolve(import.meta.dirname, '../../../..');
const read = (file: string): string => readFileSync(path.join(root, file), 'utf8');
const lines = read('docs/plugins.md').split('\n');

const FILES = ['src/renderer/panels/plugins/app-api.ts', 'src/renderer/panels/plugins/look.ts', 'src/renderer/panels/contract.ts'];

/** Every interface of those files, by its name, each member with its type as written. */
const interfaces = new Map<string, ts.InterfaceDeclaration>();
for (const file of FILES) {
  ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true).forEachChild((node) => {
    if (ts.isInterfaceDeclaration(node)) interfaces.set(node.name.text, node);
  });
}

const membersOf = (members: ts.NodeArray<ts.TypeElement>): Map<string, ts.TypeNode | undefined> => new Map(members.flatMap((member) => (member.name ? [[member.name.getText(), ts.isPropertySignature(member) ? member.type : undefined] as const] : [])));

function named(name: string): Map<string, ts.TypeNode | undefined> {
  const found = interfaces.get(name);
  if (!found) throw new Error(`none of ${FILES.join(', ')} has an interface ${name}`);
  return membersOf(found.members);
}

/** The names a member's type holds, where it is one of the interfaces read or written out in place; none for a call or any other type. */
function partsOf(type: ts.TypeNode | undefined): string[] {
  if (type === undefined) return [];
  if (ts.isTypeLiteralNode(type)) return [...membersOf(type.members).keys()];
  const name = ts.isTypeReferenceNode(type) ? type.typeName.getText() : '';
  return interfaces.has(name) ? [...named(name).keys()] : [];
}

/** The rows of the table whose first heading is `heading`, by each name its first column gives. */
function rows(heading: string): Map<string, string> {
  const start = lines.findIndex((line) => line.startsWith(`| ${heading} |`));
  if (start < 0) throw new Error(`docs/plugins.md has no table headed ${heading}`);
  const found = new Map<string, string>();
  for (const line of lines.slice(start + 2)) {
    if (!line.startsWith('|')) break;
    for (const [, name] of (/^\| ([^|]+) \|/.exec(line)?.[1] ?? '').matchAll(/`(\w+)[^`]*`/g)) found.set(name, line);
  }
  return found;
}

const sorted = (names: Iterable<string>): string[] => [...names].sort();

/** The tables that name an interface whole, by their first heading. */
const TABLES: [string, string][] = [
  ['`app`', 'AppApi'],
  ['`app.sessions`', 'SessionsApi'],
  ['`app.terminalArea`', 'TerminalAreaApi'],
  ['`app.look`', 'LookKit'],
  ['`host` | What it does', 'PluginPanelHost'],
  ['A session', 'SessionInfo'],
  ['An action', 'SessionAction'],
  ['A mark', 'SessionMark'],
  ['The place', 'TranscriptReaderPlace'],
  ['The view', 'TranscriptReader'],
];

/** The parts of `app` with a table of their own. */
const WITH_TABLE = ['sessions', 'terminalArea', 'look'];

describe('the window API in docs/plugins.md', () => {
  it.each(TABLES)('the table headed %s names every name of %s, and no other', (heading, type) => {
    expect(sorted(rows(heading).keys())).toEqual(sorted(named(type).keys()));
  });

  it.each([
    ['`app`', 'AppApi'],
    ['`app.look`', 'LookKit'],
  ])('a row of the table headed %s names every name its part holds, where the part has no table of its own', (heading, type) => {
    const table = rows(heading);
    const missing = [...named(type)].filter(([name]) => !WITH_TABLE.includes(name)).flatMap(([name, held]) => partsOf(held).filter((part) => !new RegExp(`\`${part}\\b`).test(table.get(name) ?? '')).map((part) => `${name}.${part}`));
    expect(missing).toEqual([]);
  });

  it('names nothing of `app` the API does not have, up to where it is about testing, whose `app` is the harness', () => {
    const app = named('AppApi');
    const testing = lines.indexOf('## Testing a plugin');
    expect(testing).toBeGreaterThan(0);
    const wrong = lines.slice(0, testing).flatMap((line, at) =>
      [...line.matchAll(/(?<![\w./-])app\.(\w+)(?:\.(\w+))?/g)]
        .filter(([, name, part]: (string | undefined)[]) => !app.has(name ?? '') || (part !== undefined && !partsOf(app.get(name ?? '')).includes(part)))
        .map(([said]) => `${at + 1}: ${said}`),
    );
    expect(wrong).toEqual([]);
  });
});
