import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { drawnAs, readPlugin, type PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';

let plugin: PluginRead;
beforeAll(async () => {
  plugin = await readPlugin(path.resolve(__dirname, '..'));
});

/** The plugin's full name, which names its kind, its needs-you types and its category. */
const PULL_REQUESTS = 'claude-ui/pull-requests';

/** The plugin's kind, by its full name. */
const PR = `${PULL_REQUESTS}/pr`;

/** The plugin's category of PRs ready to merge, by its full name. */
const READY_TO_MERGE = `${PULL_REQUESTS}/ready-to-merge`;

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
    expect(plugin.categories).toEqual([{ id: READY_TO_MERGE, label: 'Ready to merge', order: 30, enabled: true }]);
    expect(plugin.types.map((type) => type.id)).toEqual(['approved', 'changes-requested', 'checks-failed', 'closed', 'conflict', 'merged', 'new-commits', 'reopened', 'review-requested'].map((change) => `${PR}.${change}`));
  });

  it('fires the types that ask the author to act only for your own PRs, those about your review for a PR you review, and the rest for every role, each in its category', () => {
    expect(Object.fromEntries(plugin.types.map((type) => [type.id, [type.category, type.roles]]))).toEqual({
      [`${PR}.approved`]: [READY_TO_MERGE, ['own']],
      [`${PR}.changes-requested`]: ['back-to-work', ['own']],
      [`${PR}.checks-failed`]: ['back-to-work', ['own']],
      [`${PR}.closed`]: ['finish-up', ['own', 'reviewing', 'other']],
      [`${PR}.conflict`]: ['back-to-work', ['own']],
      [`${PR}.merged`]: ['finish-up', ['own', 'reviewing', 'other']],
      [`${PR}.new-commits`]: ['look-again', ['reviewing']],
      [`${PR}.reopened`]: ['look-again', ['own', 'reviewing', 'other']],
      [`${PR}.review-requested`]: ['look-again', ['reviewing']],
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
