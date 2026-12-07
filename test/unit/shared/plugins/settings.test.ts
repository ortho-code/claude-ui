import { describe, expect, it } from 'vitest';
import { pluginsProblem, switchedOff } from '../../../../src/shared/plugins/settings';

describe('pluginsProblem', () => {
  it('takes plugin names each switched on or off, or naming nothing', () => {
    expect(pluginsProblem({ 'claude-ui/artifacts': { enabled: false }, 'acme/todo': { enabled: true }, other: {} })).toBeNull();
  });

  it('names every mistake: not an object, an entry not an object, a field it does not change, enabled not true or false, and options not an object', () => {
    expect(pluginsProblem(['artifacts'])).toBe('It has to be an object of plugin names, each an object of what it changes, such as { "claude-ui/artifacts": { "enabled": false } }.');
    expect(pluginsProblem({ 'claude-ui/artifacts': false, 'acme/todo': { enabled: 'no', colour: 'red', options: [] } })).toBe(
      'claude-ui/artifacts is not an object. acme/todo.colour is not something a plugin\'s entry changes; it changes "enabled" and "options". acme/todo.enabled is not true or false. acme/todo.options is not an object of option names.',
    );
    expect(pluginsProblem({ 'acme/todo': { options: { anything: 1 } } })).toBeNull();
  });
});

describe('switchedOff', () => {
  it('names the plugins switched off alone, not those switched on or naming nothing', () => {
    expect([...switchedOff({ 'claude-ui/artifacts': { enabled: false }, 'acme/todo': { enabled: true }, other: {} })]).toEqual(['claude-ui/artifacts']);
  });
});
