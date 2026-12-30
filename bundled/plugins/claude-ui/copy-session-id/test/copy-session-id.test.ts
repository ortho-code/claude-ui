import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readPlugin } from '@ortho-code/claude-ui-plugin-kit/testing';

describe('the copy session id plugin', () => {
  it('reads as the app reads it, with nothing kept from being used and nothing noted', async () => {
    const plugin = await readPlugin(path.resolve(__dirname, '..'));
    expect(plugin.problems).toEqual([]);
    expect(plugin.notes).toEqual([]);
  });

  it('loads as the window starts, since nothing else would load it', async () => {
    const plugin = await readPlugin(path.resolve(__dirname, '..'));
    expect(plugin.manifest?.window).toMatchObject({ entry: 'window.js', start: true });
  });
});
