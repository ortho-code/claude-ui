import { describe, expect, it } from 'vitest';
import { optionsOf } from '@ortho-code/claude-ui-plugin-kit/app/helpers/experimental';

describe('optionsOf', () => {
  it('hands over the entry’s options as written, and nothing for an entry without', () => {
    expect(optionsOf({ id: 'a', type: 'command', options: { command: 'ls' } })).toEqual({ command: 'ls' });
    expect(optionsOf({ id: 'a', type: 'command' })).toEqual({});
    expect(optionsOf(null)).toEqual({});
  });
});
