import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { readJsonc } from '../../../../src/main/config/jsonc';
import { CONTROL_NAMES } from '../../../../src/shared/helpers/control-file';
import { DETAIL_FIELDS, OPENS_PAGE_FIELDS, FIELD_FIELDS, RULE_FIELDS, FILTER_FIELDS, KIND_FIELDS, KNOWN_FIELDS, LINK_FIELDS, LINKS_FIELDS, MAIN_FIELDS, MANIFEST_FIELDS, MANIFEST_OPENS_FIELDS, OPENS_FIELDS, OUTPUT_FIELDS, PILL_FIELDS, ROLE_FIELDS, SESSION_FIELD_FIELDS, TOKENS_FIELDS, VALUE_FIELDS, WINDOW_API, WINDOW_API_MINOR, WINDOW_FIELDS } from '../../../../src/shared/plugins/contract';
import { checkPluginManifest } from '../../../../src/shared/plugins/manifest';
import { FIELDS } from '../../../../src/shared/status/needs-you';

// docs/plugins.md is the contract a plugin is written against, and these are the lists the app's checkers read it by: a field one names that the other does not is the drift this holds shut.
const doc = readFileSync(new URL('../../../../docs/plugins.md', import.meta.url), 'utf8');
const lines = doc.split('\n');

/** The field names in the first column of the first table under `heading`. */
function tableFields(heading: string): string[] {
  const start = lines.indexOf(heading);
  expect(start, `docs/plugins.md has no "${heading}"`).toBeGreaterThanOrEqual(0);
  const fields: string[] = [];
  let inTable = false;
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith('#') || (inTable && !line.startsWith('|'))) break;
    inTable ||= line.startsWith('|');
    const match = /^\| `([^`]+)` \|/.exec(line);
    if (match) fields.push(match[1]);
  }
  return fields;
}

/** Every JSON block the document marks `<!-- checked: kind -->`. */
function checkedBlocks(kind: string): string[] {
  const blocks: string[] = [];
  for (const [index, line] of lines.entries()) {
    if (line !== `<!-- checked: ${kind} -->` || lines[index + 1] !== '```json') continue;
    blocks.push(lines.slice(index + 2, lines.indexOf('```', index + 2)).join('\n'));
  }
  return blocks;
}

/** A list in order, so the document may name fields in the order that reads best. */
const sorted = (names: readonly string[]): string[] => [...names].sort();

describe('docs/plugins.md', () => {
  it('names every field of plugin.json, of its links, of a kind and its roles, fields and values, of a pill and of a record filter, and no other', () => {
    expect(sorted(tableFields('### `plugin.json`'))).toEqual(sorted(MANIFEST_FIELDS));
    expect(sorted(tableFields('### `links`'))).toEqual(sorted(LINKS_FIELDS));
    expect(sorted(tableFields('### `window`'))).toEqual(sorted(WINDOW_FIELDS));
    expect(sorted(tableFields('### `opens`'))).toEqual(sorted(MANIFEST_OPENS_FIELDS));
    expect(sorted(tableFields('### `main`'))).toEqual(sorted(MAIN_FIELDS));
    expect(sorted(tableFields('### A kind'))).toEqual(sorted(KIND_FIELDS));
    expect(sorted(tableFields('### A pill'))).toEqual(sorted(PILL_FIELDS));
    expect(sorted(tableFields('### A record filter'))).toEqual(sorted(FILTER_FIELDS));
    expect(sorted(tableFields('### A role'))).toEqual(sorted(ROLE_FIELDS));
    expect(sorted(tableFields('### A field'))).toEqual(sorted(FIELD_FIELDS));
    expect(sorted(tableFields('### A value'))).toEqual(sorted(VALUE_FIELDS));
    expect(sorted(tableFields('### A rule'))).toEqual(sorted(RULE_FIELDS));
    expect(sorted(tableFields('### A session field'))).toEqual(sorted(SESSION_FIELD_FIELDS));
  });

  it('names every field of what a script prints, at every level, and no other', () => {
    expect(sorted(tableFields('## What the script prints'))).toEqual(sorted(OUTPUT_FIELDS));
    expect(sorted(tableFields('### A link'))).toEqual(sorted(LINK_FIELDS));
    expect(sorted(tableFields('### Where it opens'))).toEqual(sorted(OPENS_FIELDS));
    expect(sorted(tableFields('### `page`'))).toEqual(sorted(OPENS_PAGE_FIELDS));
    expect(sorted(tableFields('### What is known of a link'))).toEqual(sorted(KNOWN_FIELDS));
    expect(sorted(tableFields('### A value with tokens'))).toEqual(sorted(TOKENS_FIELDS));
    expect(sorted(tableFields('### A line under a link'))).toEqual(sorted(DETAIL_FIELDS));
  });

  it('names every field of a needs-you type, and no other', () => {
    expect(sorted(tableFields('### A needs-you type'))).toEqual(sorted(FIELDS.type));
  });

  it('names every name a control file may use, and no other', () => {
    expect(sorted(tableFields('### Saying when it runs next'))).toEqual(sorted(CONTROL_NAMES));
  });

  it('gives a sound plugin.json in each of its examples', () => {
    const blocks = checkedBlocks('plugin.json');
    expect(blocks).toHaveLength(2);
    for (const block of blocks) {
      const parsed = readJsonc(block);
      if (!parsed.ok) throw new Error(parsed.error);
      const checked = checkPluginManifest('acme/todo', '/plugins/acme/todo', parsed.json);
      expect([...checked.problems, ...checked.notes]).toEqual([]);
    }
  });

  it('says which window API this build has where it says what `api` names', () => {
    expect(lines.find((line) => line.startsWith('| `api` |'))).toContain(`this build has ${WINDOW_API}.${WINDOW_API_MINOR}, so it reads major ${WINDOW_API} with a minor up to ${WINDOW_API_MINOR} and`);
  });

  it('says what each minor of the window API added, up to the one this build has', () => {
    const start = lines.findIndex((line) => line.startsWith('What each minor of the window API added'));
    expect(start, 'docs/plugins.md lists no minors of the window API').toBeGreaterThanOrEqual(0);
    const after = lines.slice(start + 1);
    const table = after.slice(after.findIndex((line) => line.startsWith('|')));
    const rows = table.slice(0, table.findIndex((line) => !line.startsWith('|')));
    const listed = rows.flatMap((line) => /^\| `([^`]+)` \|/.exec(line)?.[1] ?? []);
    expect(listed).toEqual(Array.from({ length: WINDOW_API_MINOR + 1 }, (_, minor) => `${WINDOW_API}.${minor}`));
  });
});
