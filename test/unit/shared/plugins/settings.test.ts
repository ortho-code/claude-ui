import { describe, expect, it } from 'vitest';
import { pluginsProblem, switchedOff } from '../../../../src/shared/plugins/settings';

describe('pluginsProblem', () => {
  it('takes plugin names each switched on or off, or naming nothing', () => {
    expect(pluginsProblem({ artifacts: { enabled: false }, todo: { enabled: true }, other: {} })).toBeNull();
  });

  it('names every mistake: not an object, an entry not an object, a field it does not change, and enabled not true or false', () => {
    expect(pluginsProblem(['artifacts'])).toBe('It has to be an object of plugin names, each an object of what it changes, such as { "artifacts": { "enabled": false } }.');
    expect(pluginsProblem({ artifacts: false, todo: { enabled: 'no', colour: 'red' } })).toBe('artifacts is not an object. todo.colour is not something a plugin\'s entry changes; it changes "enabled". todo.enabled is not true or false.');
  });
});

describe('switchedOff', () => {
  it('names the plugins switched off alone, not those switched on or naming nothing', () => {
    expect([...switchedOff({ artifacts: { enabled: false }, todo: { enabled: true }, other: {} })]).toEqual(['artifacts']);
  });
});
