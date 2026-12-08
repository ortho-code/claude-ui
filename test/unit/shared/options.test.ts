import { describe, expect, it } from 'vitest';
import { checkDeclarations, DECLARABLE, optionEnv, optionProblems, optionValues, type OptionsDecl } from '../../../src/shared/options';
import type { OptionDecl } from '../../../src/shared/plugins/contract';

const ask: OptionDecl = { name: 'ask', kind: 'on-off' };
const days: OptionDecl = { name: 'days', kind: 'number' };
const tracker: OptionsDecl = { name: 'tracker', owner: 'plugin', options: [ask, days], exactlyOne: [] };

describe('an on-off and a number', () => {
  it('take true or false, and a number', () => {
    expect(optionProblems({ ask: false, days: 0.5 }, tracker)).toEqual([]);
  });

  it.each([
    [{ ask: 'false' }, 'ask is not true or false.'],
    [{ days: '7' }, 'days is not a number.'],
    [{ days: Number.NaN }, 'days is not a number.'],
  ])('refuse %j: %s', (options, problem) => {
    expect(optionProblems(options, tracker)).toEqual([problem]);
  });

  it('are handed to the script as JavaScript writes them, an option left out not handed', () => {
    expect(optionEnv(optionValues([ask, days], { ask: true, days: 7 }))).toEqual({ CLAUDE_UI_OPTION_ASK: 'true', CLAUDE_UI_OPTION_DAYS: '7' });
    expect(optionValues([ask, days], { days: 0 })).toEqual({ days: '0' });
  });

  it('are declared by their kind, as a text and a list are', () => {
    expect(checkDeclarations([{ name: 'ask', kind: 'on-off', default: false }, { name: 'days', kind: 'number' }], how).declared).toEqual([{ ...ask, default: false }, days]);
  });
});

const how = { list: 'options', one: 'option', kinds: DECLARABLE, kindsFor: 'a manifest can declare', taken: () => null };

describe('a default', () => {
  it('is handed in place of an option not given, and an option given is handed as given', () => {
    const declared = [
      { ...ask, default: true },
      { ...days, default: 3 },
      { name: 'label', kind: 'text' as const },
    ];
    expect(optionValues(declared, {})).toEqual({ ask: 'true', days: '3' });
    expect(optionValues(declared, { ask: false, label: 'bug' })).toEqual({ ask: 'false', days: '3', label: 'bug' });
  });

  it.each([
    [[{ name: 'ask', kind: 'on-off' }], 'option ask: an on-off needs a default, true or false.'],
    [[{ name: 'ask', kind: 'on-off', default: 'yes' }], 'option ask: default is not true or false.'],
    [[{ name: 'days', kind: 'number', default: '7' }], 'option days: default is not a number.'],
    [[{ name: 'label', kind: 'text', default: '' }], 'option label: default is empty.'],
    [[{ name: 'ask', kind: 'on-off', default: true, words: '' }], 'option ask: words is not text.'],
    [[{ name: 'actions', kind: 'list', fields: [{ name: 'button', kind: 'text', default: 'Go' }] }], 'option actions: field button: a field has no default; an item that leaves it out leaves it to the script.'],
  ])('refuses %j: %s', (declared, problem) => {
    expect(checkDeclarations(declared, how).problems).toEqual([problem]);
  });

  it('is optional for every kind but an on-off, and words name the option where given', () => {
    const checked = checkDeclarations([{ name: 'days', kind: 'number' }, { name: 'ask', kind: 'on-off', default: true, words: 'Ask about each ticket' }], how);
    expect(checked.problems).toEqual([]);
    expect(checked.declared[1]).toEqual({ name: 'ask', kind: 'on-off', default: true, words: 'Ask about each ticket' });
  });

  it('name the owner of an option not declared as it is called', () => {
    expect(optionProblems({ colour: 'red' }, tracker)).toEqual(['colour is not an option of the tracker plugin (it has: ask, days).']);
  });
});
