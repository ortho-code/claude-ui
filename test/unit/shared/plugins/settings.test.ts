import { describe, expect, it } from 'vitest';
import { openersProblem, outOfForce, pluginsProblem, switchedOff } from '../../../../src/shared/plugins/settings';

describe('outOfForce', () => {
  const out = [
    { name: 'acme/todo', why: 'it is switched off in the settings' },
    { name: 'acme/tickets', why: 'it requires acme/base, which is not in force' },
  ];

  it('finds the plugin a full name belongs to, and none for a name of a plugin in force or one sharing only the start of its name', () => {
    expect(outOfForce('acme/tickets/board', out)).toBe(out[1]);
    expect(outOfForce('acme/board/todo', out)).toBeNull();
    expect(outOfForce('acme/todos/list', out)).toBeNull();
  });
});

describe('pluginsProblem', () => {
  it('takes plugin names each switched on or off, or naming nothing', () => {
    expect(pluginsProblem({ 'acme/tickets': { enabled: false }, 'acme/todo': { enabled: true }, other: {} })).toBeNull();
  });

  it('names every mistake: not an object, an entry not an object, a field it does not change, enabled not true or false, and options not an object', () => {
    expect(pluginsProblem(['artifacts'])).toBe('It has to be an object of plugin names, each an object of what it changes, such as { "<vendor>/<name>": { "enabled": false } }.');
    expect(pluginsProblem({ 'acme/tickets': false, 'acme/todo': { enabled: 'no', colour: 'red', options: [] } })).toBe(
      'acme/tickets is not an object. acme/todo.colour is not something a plugin\'s entry changes; it changes "enabled" and "options". acme/todo.enabled is not true or false. acme/todo.options is not an object of option names.',
    );
    expect(pluginsProblem({ 'acme/todo': { options: { anything: 1 } } })).toBeNull();
  });
});

describe('switchedOff', () => {
  it('names the plugins switched off alone, not those switched on or naming nothing', () => {
    expect([...switchedOff({ 'acme/tickets': { enabled: false }, 'acme/todo': { enabled: true }, other: {} })]).toEqual(['acme/tickets']);
  });
});

describe('openersProblem', () => {
  it('takes a plugin’s name for file or page, and nothing for any', () => {
    expect(openersProblem({ file: 'acme/notepad', page: 'acme/viewer' })).toBeNull();
    expect(openersProblem({})).toBeNull();
  });

  it('refuses anything but an object, a kind no plugin opens, and a value that is no plugin’s name', () => {
    expect(openersProblem(['acme/notepad'])).toMatch(/^It has to be an object/);
    expect(openersProblem({ url: 'acme/browser' })).toMatch(/^url is not a kind a plugin opens/);
    expect(openersProblem({ file: 'notepad' })).toBe("file does not name a plugin by its name, its vendor's and its own joined by a slash, such as acme/notepad.");
  });
});
