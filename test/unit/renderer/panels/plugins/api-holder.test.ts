import type { AppApi } from '@claude-ui/plugin-kit/app';
import { describe, expect, it } from 'vitest';
import { apiHolder } from '../../../../../src/renderer/panels/plugins/api-holder';

describe("a plugin's API holder", () => {
  it('throws, naming the plugin, until activate hands it the API, and answers that API after', () => {
    const { startedWith, app } = apiHolder('acme/notepad');
    expect(() => app()).toThrow('acme/notepad is not started');
    const given = { plugin: { name: 'acme/notepad' } } as AppApi;
    startedWith(given);
    expect(app()).toBe(given);
  });
});
