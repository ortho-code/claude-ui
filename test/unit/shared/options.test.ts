import { describe, expect, it } from 'vitest';
import { checkDeclarations, DECLARABLE, optionEnv, optionProblems, optionValues, type OptionDecl, type OptionsDecl } from '../../../src/shared/options';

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
    const how = { list: 'options', one: 'option', kinds: DECLARABLE, kindsFor: 'a manifest can declare', taken: () => null };
    expect(checkDeclarations([{ name: 'ask', kind: 'on-off' }, { name: 'days', kind: 'number' }], how).declared).toEqual([ask, days]);
  });

  it('name the owner of an option not declared as it is called', () => {
    expect(optionProblems({ colour: 'red' }, tracker)).toEqual(['colour is not an option of the tracker plugin (it has: ask, days).']);
  });
});
