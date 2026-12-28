import { afterEach, describe, expect, it } from 'vitest';
import { checkPluginManifest } from '../../../../src/shared/plugins/manifest';
import { registerMarkNames } from '../../../../src/shared/plugins/marks';
import { coreFields } from '../../../../src/shared/query/fields';
import { viewsOf } from '../../../../src/shared/views/view';
import { ticketsNeedsYou } from '../../../tickets';

const AT = 'plugins/acme/jotter/plugin.json: ';
const WINDOW = { entry: 'window.js', api: '1.4' };
const check = (marks: unknown, window: unknown = WINDOW) => checkPluginManifest('acme/jotter', '/plugins/acme/jotter', { format: 1, version: '1.0.0', title: 'Jotter', window, marks });

afterEach(() => registerMarkNames([]));

describe("a plugin's marks", () => {
  it('are read by their own ids', () => {
    expect(check(['jot', 'quiet']).manifest?.marks).toEqual(['jot', 'quiet']);
    expect(check(undefined).manifest?.marks).toEqual([]);
  });

  it('name each mistake: an id not written as one, one given twice, and no window code to draw them', () => {
    expect(check(['Bad Id']).problems).toEqual([`${AT}marks[0] "Bad Id" is not lowercase letters, digits, hyphens and underscores.`]);
    expect(check(['jot', 'jot']).problems).toEqual([`${AT}marks names jot twice.`]);
    expect(checkPluginManifest('acme/jotter', '/p', { format: 1, version: '1.0.0', title: 'Jotter', views: ['v.jsonc'], marks: ['jot'] }).problems).toEqual([`${AT}marks is for window code, which draws them, and window is missing.`]);
  });

  it("are what a section's hides may name by full name, beside the app's marks, while their plugin is in force", () => {
    const view = (hides: string[]) => [{ name: 'calm.jsonc', json: { id: 'calm', name: 'Calm', query: '', sections: [{ id: 'all', name: 'All', query: '', sort: 'activity', lines: 'time', hides }] } }];
    expect(viewsOf(view(['acme/jotter/jot']), coreFields(ticketsNeedsYou())).problems).toHaveLength(1);
    registerMarkNames(['acme/jotter/jot']);
    expect(viewsOf(view(['acme/jotter/jot', 'worktree']), coreFields(ticketsNeedsYou())).problems).toEqual([]);
    expect(viewsOf(view(['acme/jotter/nte']), coreFields(ticketsNeedsYou())).problems).toHaveLength(1);
  });
});
