import { describe, expect, it } from 'vitest';
import { hold, releaseAll } from '../../../../../src/renderer/panels/plugins/registry';

describe('the registry', () => {
  it('takes back what a plugin registered, the last first, each once, and leaves what was taken back early', () => {
    const done: string[] = [];
    hold('acme/a', () => done.push('first'));
    const early = hold('acme/a', () => done.push('early'));
    hold('acme/a', () => done.push('last'));
    hold('acme/b', () => done.push('other plugin'));
    early();
    releaseAll('acme/a');
    releaseAll('acme/a');
    expect(done).toEqual(['early', 'last', 'first']);
    releaseAll('acme/b');
  });
});
