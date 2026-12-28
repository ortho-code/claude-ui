import { describe, expect, it } from 'vitest';
import { byRequirements } from '../../../../src/main/plugins/requires';
import type { LoadedPlugin } from '../../../../src/main/plugins/runs';
import type { KindManifest } from '../../../../src/shared/plugins/contract';
import { kindManifest } from '../../../plugins';

/** A plugin called `name`, declaring `kinds`, requiring `requires` and adding links to `adds`. */
function plugin(name: string, { kinds = [], requires = [], adds = [] }: { kinds?: KindManifest[]; requires?: string[]; adds?: string[] } = {}): LoadedPlugin {
  return { name, dir: `/plugins/${name}`, revision: 'r1', unread: null, added: [], needsYou: [], views: { files: [], unread: [] }, options: {}, manifest: { name, version: '1.0.0', title: name, description: null, author: null, requires, recommends: [], needsYou: [], panels: [], views: [], links: { kinds, adds, records: [], run: adds.length > 0 ? 'links.js' : null, interval: null, focus: null }, options: [], window: null, opens: null, main: null, tokens: {}, sessionFields: [], sorts: [], marks: [], holds: null, groupings: [], nestings: [] } };
}

const ticket = kindManifest('ticket');
const base = plugin('tickets', { kinds: [ticket] });
const tracker = plugin('tracker', { requires: ['tickets'], adds: ['ticket'] });

const names = (plugins: readonly LoadedPlugin[]): string[] => plugins.map((each) => each.name);

describe('byRequirements', () => {
  it('puts a required plugin before the plugins requiring it, though it was read after them, and gives each the kinds it adds to', () => {
    const { inForce, leftOut } = byRequirements([tracker, base], new Set());
    expect(names(inForce)).toEqual(['tickets', 'tracker']);
    expect(inForce[1]?.added).toEqual([ticket]);
    expect(leftOut).toEqual([]);
  });

  it('keeps the order read among plugins that require nothing of each other', () => {
    expect(names(byRequirements([plugin('b'), plugin('a'), plugin('c')], new Set()).inForce)).toEqual(['b', 'a', 'c']);
  });

  it('leaves out a plugin whose requirement is switched off, or no plugin is named, saying which', () => {
    expect(byRequirements([base, tracker], new Set(['tickets']))).toEqual({ inForce: [], leftOut: [{ name: 'tracker', why: 'it requires tickets, which is switched off' }] });
    expect(byRequirements([tracker], new Set()).leftOut).toEqual([{ name: 'tracker', why: 'it requires tickets, which no plugin is named' }]);
  });

  it('leaves out a plugin requiring one that is left out, however deep', () => {
    const mirror = plugin('mirror', { requires: ['tracker'] });
    expect(byRequirements([mirror, tracker], new Set()).leftOut).toEqual([
      { name: 'tracker', why: 'it requires tickets, which no plugin is named' },
      { name: 'mirror', why: 'it requires tracker, which is left out' },
    ]);
  });

  it('leaves out plugins that require each other in a loop, and one waiting on them', () => {
    const { inForce, leftOut } = byRequirements([plugin('a', { requires: ['b'] }), plugin('b', { requires: ['a'] }), plugin('c', { requires: ['a'] }), base], new Set());
    expect(names(inForce)).toEqual(['tickets']);
    expect(leftOut.map((each) => each.name)).toEqual(['a', 'b', 'c']);
    expect(leftOut[0]?.why).toBe('it requires b, and plugins that require each other in a loop are left out');
  });

  it('leaves out a plugin adding links to a kind no plugin it requires declares', () => {
    const stray = plugin('stray', { requires: ['tickets'], adds: ['story'] });
    expect(byRequirements([base, stray], new Set()).leftOut).toEqual([{ name: 'stray', why: 'it adds links to story, which no plugin it requires declares' }]);
  });
});
