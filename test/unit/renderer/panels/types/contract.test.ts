import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { KINDS, MANIFEST_FIELDS, checkManifest } from '../../../../../src/renderer/panels/types/folder';
import { DECLARABLE, FIELD_KINDS, OPTION_FIELDS } from '../../../../../src/shared/options';
import { readListDocument } from '../../../../../src/renderer/panels/types/list-doc';
import { CUTS, LIST_FIELDS, LIVE_FIELDS } from '../../../../../src/renderer/panels/types/list-shape';
import { TONES } from '../../../../../src/renderer/ui/tone';
import { CONTROL_NAMES } from '../../../../../src/shared/helpers/control-file';
import { SNAPSHOT_FIELDS } from '../../../../../src/renderer/panels/snapshot';

// docs/panel-types.md is the contract a type is written against, and these are the checkers that read it: a field one names that the other does not is the drift this holds shut.
const doc = readFileSync(new URL('../../../../../docs/panel-types.md', import.meta.url), 'utf8');
const lines = doc.split('\n');

/** The field names in the first column of the first table under `heading`: a section may go on to a second table of something else, as the sessions file's reasons. */
function tableFields(heading: string): string[] {
  const start = lines.indexOf(heading);
  expect(start, `docs/panel-types.md has no "${heading}"`).toBeGreaterThanOrEqual(0);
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

/** The names in backticks after the colon of the line starting with `prefix`. */
function listed(prefix: string): string[] {
  const line = lines.find((text) => text.startsWith(prefix));
  expect(line, `docs/panel-types.md has no line starting "${prefix}"`).toBeDefined();
  return [...line!.slice(line!.indexOf(':')).matchAll(/`([a-z][a-z-]*)`/g)].map((match) => match[1]);
}

/** Every JSON block the document marks `<!-- checked: kind -->`. */
function checkedBlocks(kind: string): string[] {
  const blocks: string[] = [];
  for (const [index, line] of lines.entries()) {
    if (line !== `<!-- checked: ${kind} -->` || lines[index + 1] !== '```json') continue;
    const end = lines.indexOf('```', index + 2);
    blocks.push(lines.slice(index + 2, end).join('\n'));
  }
  return blocks;
}

/** A list in order, so the document may name fields in the order that reads best. */
const sorted = (names: readonly string[]): string[] => [...names].sort();

describe('docs/panel-types.md', () => {
  it('names every field of panel.json and of an option in it, and no other', () => {
    expect(sorted(tableFields('### `panel.json`'))).toEqual(sorted(MANIFEST_FIELDS));
    expect(sorted(tableFields('### An option'))).toEqual(sorted(OPTION_FIELDS));
  });

  it('names every name a control file may use, and no other', () => {
    expect(sorted(tableFields('### Saying when it runs next'))).toEqual(sorted(CONTROL_NAMES));
  });

  it('names every kind, and every kind an option can be', () => {
    expect(sorted(listed('`kind` is one of:'))).toEqual(sorted(KINDS));
    expect(sorted(listed("An option's `kind` is one of:"))).toEqual(sorted(DECLARABLE));
    expect(sorted(listed("A field's `kind` is one of:"))).toEqual(sorted(FIELD_KINDS));
  });

  it('names every field of the list a script prints, at every level, and no other', () => {
    expect(sorted(tableFields('### The list'))).toEqual(sorted(LIST_FIELDS.document));
    expect(sorted(tableFields('### A section'))).toEqual(sorted(LIST_FIELDS.section));
    expect(sorted(tableFields('### An item'))).toEqual(sorted(LIST_FIELDS.item));
    expect(sorted(tableFields('### A part'))).toEqual(sorted(LIST_FIELDS.part));
    expect(sorted(tableFields('### An action'))).toEqual(sorted(LIST_FIELDS.action));
    expect(sorted(tableFields('### A verb'))).toEqual(sorted(LIST_FIELDS.verb));
    expect(sorted(tableFields('### A `session`'))).toEqual(sorted(LIST_FIELDS.session));
    expect(sorted(tableFields('### A `copy`'))).toEqual(sorted(LIST_FIELDS.copy));
    expect(sorted(tableFields('### A view'))).toEqual(sorted(LIST_FIELDS.view));
    expect(sorted(tableFields('### A live value'))).toEqual(sorted(LIST_FIELDS.live));
    expect(sorted(listed("A live value's `field` is one of:"))).toEqual(sorted(LIVE_FIELDS));
    expect(sorted(listed('`tone` is one of:'))).toEqual(sorted(TONES));
    expect(sorted(listed('`cut` is one of:'))).toEqual(sorted(CUTS));
  });

  it('names every field of a session in the sessions file, and no other', () => {
    expect(sorted(tableFields('### The sessions'))).toEqual(sorted(SNAPSHOT_FIELDS));
  });

  it('shows a panel.json the app reads without a word to say about it', () => {
    const blocks = checkedBlocks('manifest');
    expect(blocks.length).toBeGreaterThan(0);
    for (const block of blocks) {
      const checked = checkManifest({ name: 'example', dir: '/types/example', status: 'read', error: null, json: JSON.parse(block) });
      expect(checked.problems).toEqual([]);
      expect(checked.notes).toEqual([]);
    }
  });

  it('shows a list the app draws', () => {
    const blocks = checkedBlocks('list');
    expect(blocks.length).toBeGreaterThan(0);
    for (const block of blocks) expect(readListDocument(block).problems).toEqual([]);
  });
});
