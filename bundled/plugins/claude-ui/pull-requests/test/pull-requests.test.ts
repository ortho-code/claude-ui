import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { drawnAs, readPlugin, type PluginRead } from '../../../../../src/plugin-kit';

let plugin: PluginRead;
beforeAll(async () => {
  plugin = await readPlugin(path.resolve(__dirname, '..'));
});

/** What a forge prints of a PR in `states`, on GitHub. */
const known = (...states: string[]): { role: null; facts: Record<string, string[]> } => ({ role: null, facts: { state: states, forge: ['github'] } });

describe('the pull-requests plugin', () => {
  it('reads with no mistake or note: the kind pr, with its roles and its state and forge fields, and its nine needs-you types', () => {
    expect(plugin.problems).toEqual([]);
    expect(plugin.notes).toEqual([]);
    const [pr] = plugin.manifest!.links!.kinds;
    expect(pr.id).toBe('pr');
    expect(pr.roles.map((role) => role.value)).toEqual(['own', 'reviewing', 'other']);
    expect(pr.fields.map((field) => field.name)).toEqual(['state', 'forge']);
    expect(plugin.types.map((type) => type.id)).toEqual(['pr.approved', 'pr.changes-requested', 'pr.checks-failed', 'pr.closed', 'pr.conflict', 'pr.merged', 'pr.new-commits', 'pr.reopened', 'pr.review-requested']);
  });

  it('mutes a merged or closed PR, whoever it is', () => {
    expect(drawnAs(plugin, 'pr', known('merged'), 'own')).toEqual({ tone: 'muted', words: 'merged', waitsOn: null });
    expect(drawnAs(plugin, 'pr', known('closed'), 'other')).toEqual({ tone: 'muted', words: 'closed', waitsOn: null });
  });

  it('colours your PR by what it needs of you, and someone else’s as waiting on its author', () => {
    expect(drawnAs(plugin, 'pr', known('open', 'conflict'), 'own').tone).toBe('danger');
    expect(drawnAs(plugin, 'pr', known('open', 'conflict'), 'other')).toEqual({ tone: 'normal', words: 'merge conflict', waitsOn: 'the author' });
    expect(drawnAs(plugin, 'pr', known('open', 'changes-requested'), 'own').tone).toBe('attention');
  });

  it('shows your approved PR as ready only once nothing holds it back', () => {
    expect(drawnAs(plugin, 'pr', known('open', 'approved'), 'own').tone).toBe('positive');
    expect(drawnAs(plugin, 'pr', known('open', 'approved', 'checks-running'), 'own')).toEqual({ tone: 'normal', words: 'checks running', waitsOn: null });
  });

  it('asks you to look again at a PR you review that moved on', () => {
    expect(drawnAs(plugin, 'pr', known('open', 'new-commits'), 'reviewing').tone).toBe('again');
  });

  it('sets no colour for a PR the forge says nothing of', () => {
    expect(drawnAs(plugin, 'pr', undefined, 'own')).toEqual({ tone: 'normal', words: null, waitsOn: null });
  });
});
