import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PluginWindowFrom } from '../../../../../src/shared/plugins/windows';

type Heard = (plugin: string, from: PluginWindowFrom, message: unknown) => void;

let deliver: Heard = () => undefined;

beforeEach(() => {
  vi.resetModules();
  deliver = () => undefined;
  vi.stubGlobal('window', {
    claudeUi: {
      onPluginWindowMessage: (fn: Heard) => (deliver = fn),
      onPluginWindowList: () => undefined,
      pluginWindowList: () => Promise.resolve([]),
    },
  });
});

const passThrough = <A extends unknown[]>(_where: string, fn: (...args: A) => void) => fn;

describe("a plugin's windows, in the window its code runs in", () => {
  it('hand what was sent to a plugin before its code listened to its first listener, in order, and nothing of another plugin’s', async () => {
    const { listenForWindows, windowsOf } = await import('../../../../../src/renderer/panels/plugins/windows');
    listenForWindows();
    deliver('acme/notepad', 'main', 'first');
    deliver('acme/other', 'main', 'not yours');
    deliver('acme/notepad', 'main', 'second');
    const heard: unknown[] = [];
    windowsOf('acme/notepad', { self: 7, data: null }, passThrough).on((message, from) => heard.push([from, message]));
    expect(heard).toEqual([
      ['main', 'first'],
      ['main', 'second'],
    ]);
    deliver('acme/notepad', 'main', 'later');
    expect(heard).toHaveLength(3);
  });
});
