import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { drawnAs, readPlugin, type PluginRead } from '@claude-ui/plugin-kit/testing';

let plugin: PluginRead;
beforeAll(async () => {
  plugin = await readPlugin(path.resolve(__dirname, '..'));
});

/** The plugin's kind, by its full name. */
const PR = 'claude-ui/pull-requests/pr';

/** What a forge prints of a PR in `states`, on GitHub. */
const known = (...states: string[]): { role: null; facts: Record<string, string[]> } => ({ role: null, facts: { state: states, forge: ['github'] } });

describe('the pull-requests plugin', () => {
  it('reads with no mistake or note: the kind pr, with its roles and its state and forge fields, and its nine needs-you types', () => {
    expect(plugin.problems).toEqual([]);
    expect(plugin.notes).toEqual([]);
    const [pr] = plugin.manifest!.links!.kinds;
    expect(pr.id).toBe(PR);
    expect(pr.roles.map((role) => role.value)).toEqual(['own', 'reviewing', 'other']);
    expect(pr.fields.map((field) => field.name)).toEqual(['state', 'forge']);
    expect(plugin.categories).toEqual([{ id: 'ready-to-merge', label: 'Ready to merge', order: 30, enabled: true }]);
    expect(plugin.types.map((type) => type.id)).toEqual(['pr.approved', 'pr.changes-requested', 'pr.checks-failed', 'pr.closed', 'pr.conflict', 'pr.merged', 'pr.new-commits', 'pr.reopened', 'pr.review-requested']);
  });

  it('fires the types that ask the author to act only for your own PRs, those about your review for a PR you review, and the rest for every role, each in its category', () => {
    expect(Object.fromEntries(plugin.types.map((type) => [type.id, [type.category, type.roles]]))).toEqual({
      'pr.approved': ['ready-to-merge', ['own']],
      'pr.changes-requested': ['back-to-work', ['own']],
      'pr.checks-failed': ['back-to-work', ['own']],
      'pr.closed': ['finish-up', ['own', 'reviewing', 'other']],
      'pr.conflict': ['back-to-work', ['own']],
      'pr.merged': ['finish-up', ['own', 'reviewing', 'other']],
      'pr.new-commits': ['look-again', ['reviewing']],
      'pr.reopened': ['look-again', ['own', 'reviewing', 'other']],
      'pr.review-requested': ['look-again', ['reviewing']],
    });
  });

  it('mutes a merged or closed PR, whoever it is', () => {
    expect(drawnAs(plugin, PR,known('merged'), 'own')).toEqual({ tone: 'muted', words: 'merged', waitsOn: null });
    expect(drawnAs(plugin, PR,known('closed'), 'other')).toEqual({ tone: 'muted', words: 'closed', waitsOn: null });
  });

  it('colours your PR by what it needs of you, and someone else’s as waiting on its author', () => {
    expect(drawnAs(plugin, PR,known('open', 'conflict'), 'own').tone).toBe('danger');
    expect(drawnAs(plugin, PR,known('open', 'conflict'), 'other')).toEqual({ tone: 'normal', words: 'merge conflict', waitsOn: 'the author' });
    expect(drawnAs(plugin, PR,known('open', 'changes-requested'), 'own').tone).toBe('attention');
  });

  it('shows your approved PR as ready only once nothing holds it back', () => {
    expect(drawnAs(plugin, PR,known('open', 'approved'), 'own').tone).toBe('positive');
    expect(drawnAs(plugin, PR,known('open', 'approved', 'checks-running'), 'own')).toEqual({ tone: 'normal', words: 'checks running', waitsOn: null });
  });

  it('asks you to look again at a PR you review that moved on', () => {
    expect(drawnAs(plugin, PR,known('open', 'new-commits'), 'reviewing').tone).toBe('again');
  });

  it('sets no colour for a PR the forge says nothing of', () => {
    expect(drawnAs(plugin, PR,undefined, 'own')).toEqual({ tone: 'normal', words: null, waitsOn: null });
  });
});
