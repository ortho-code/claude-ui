import { describe, expect, it, vi } from 'vitest';
import { sessionActsOf } from '../../../../../src/renderer/panels/plugins/session-acts';

// In a window of a plugin's own, which knows no session, no act on one reaches the app (docs/plugins.md § The sessions).

const area = () => ({ openSession: vi.fn(), openNewSession: vi.fn(), openWorktreeSession: vi.fn(), forkSession: vi.fn(), finishSessions: vi.fn(), stopTabs: vi.fn(), showInList: vi.fn(), sessionMenu: vi.fn() });

describe('acts on sessions in a window of a plugin’s own', () => {
  it('throw, and ask nothing of the app', async () => {
    const asked = area();
    const acts = sessionActsOf('acme/board', asked, { self: 1, data: null }, vi.fn());
    expect(() => acts.open('a')).toThrow('in a window of its own');
    expect(() => acts.reveal('a')).toThrow('in a window of its own');
    expect(() => acts.menuItems('a', 'panel')).toThrow('in a window of its own');
    expect(() => acts.start('/home/acme/app')).toThrow('in a window of its own');
    expect(() => acts.startInWorktree('/home/acme/app')).toThrow('in a window of its own');
    expect(() => acts.fork('a')).toThrow('in a window of its own');
    await expect(acts.finish(['a'])).rejects.toThrow('in a window of its own');
    for (const each of Object.values(asked)) expect(each).not.toHaveBeenCalled();
  });
});
