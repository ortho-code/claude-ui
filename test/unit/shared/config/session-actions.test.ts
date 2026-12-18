import { describe, expect, it } from 'vitest';
import { sessionActionsProblem } from '../../../../src/shared/config/session-actions';
import { settingsView, type SettingsFileRead } from '../../../../src/shared/config/settings';

const holding = (json: unknown): SettingsFileRead => ({ name: 'settings.json', status: 'read', error: null, json });

describe('sessionActions in the settings', () => {
  it('takes places with an id, items and a rule, and hidden item names', () => {
    expect(sessionActionsProblem({})).toBeNull();
    expect(sessionActionsProblem({ places: [{ id: 'open' }, { id: 'mine', items: ['fork', '*'], rule: true }], hidden: ['scheduled', 'acme/todo/flag'] })).toBeNull();
  });

  it('refuses what is not its shape, each with why', () => {
    expect(sessionActionsProblem([])).toMatch(/^It has to be an object/);
    expect(sessionActionsProblem({ order: [] })).toBe('"order" is not a field of it: it takes "places" and "hidden".');
    expect(sessionActionsProblem({ hidden: 'scheduled' })).toBe('"hidden" has to be a list of item names, such as ["scheduled"].');
    expect(sessionActionsProblem({ places: { id: 'open' } })).toBe('"places" has to be a list of places, such as [{ "id": "open" }].');
    expect(sessionActionsProblem({ places: ['open'] })).toBe('"places" entry 1 has to be an object, such as { "id": "open" }.');
    expect(sessionActionsProblem({ places: [{ id: 'Mine' }] })).toBe('"places" entry 1 needs an "id" of lowercase letters, digits, hyphens and underscores, such as "mine".');
    expect(sessionActionsProblem({ places: [{ id: 'open', after: 'copy' }] })).toBe('"places" entry 1: "after" is not a field of a place: it takes "id", "items" and "rule".');
    expect(sessionActionsProblem({ places: [{ id: 'open' }, { id: 'open' }] })).toBe('"places" names "open" more than once.');
    expect(sessionActionsProblem({ places: [{ id: 'mine', items: [''] }] })).toBe('"places" entry "mine": "items" has to be a list of item names, "*" for its other items.');
    expect(sessionActionsProblem({ places: [{ id: 'mine', rule: 'yes' }] })).toBe('"places" entry "mine": "rule" has to be true or false.');
  });

  it('is in force as the file gives it, and a mistake in its shape leaves the menu as the app ships it, with why', () => {
    expect(settingsView(holding({ sessionActions: { hidden: ['scheduled'] } })).sessionActions).toEqual({ value: { hidden: ['scheduled'] }, problem: null });
    expect(settingsView(holding({ sessionActions: { hidden: 'scheduled' } })).sessionActions).toEqual({ value: {}, problem: '"hidden" has to be a list of item names, such as ["scheduled"].' });
  });
});
