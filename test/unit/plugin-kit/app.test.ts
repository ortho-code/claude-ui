import { describe, expect, it } from 'vitest';

describe("the plugin kit's window part", () => {
  it('exports no values, so a name a plugin imports from it brings no code into its bundle', async () => {
    expect(Object.keys(await import('@ortho-code/claude-ui-plugin-kit/app'))).toEqual([]);
  });
});
