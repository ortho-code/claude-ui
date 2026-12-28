import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PluginAsk, PluginAskAnswer } from '../../../../src/shared/command';
import type { PluginChanges } from '../../../../src/shared/plugins/settings';

interface Shape {
  window: boolean;
  requires?: string;
}

/** The app as the command finds it: the plugins there are, what settings.json says of them, and the window's answers. */
interface App {
  plugins: Record<string, Shape>;
  mistakes: Record<string, string>;
  settings: PluginChanges;
  problem: string | null;
  refused: string | null;
  saves: number;
  window: boolean;
  /** Started without the plugins' window code. */
  withoutWindowCode: boolean;
  /** Run once the page has loaded; null for a page that has. */
  loading: (() => void)[] | null;
  silent: boolean;
  asks: { name: string | null; load: string | null }[];
  answer: PluginAskAnswer;
}

const { app, handlers } = vi.hoisted((): { app: App; handlers: Map<string, (...args: unknown[]) => void> } => ({
  handlers: new Map(),
  app: { plugins: {}, mistakes: {}, settings: {}, problem: null, refused: null, saves: 0, window: true, withoutWindowCode: false, loading: null, silent: false, asks: [], answer: { problem: null, problems: {} } },
}));

vi.mock('../../../../src/main/plugins/frozen', () => ({ pluginWindowsLeftOut: () => app.withoutWindowCode }));
vi.mock('electron', () => ({ ipcMain: { on: (channel: string, fn: (...args: unknown[]) => void) => handlers.set(channel, fn) } }));
vi.mock('../../../../src/main/config/settings', () => ({
  readSettings: () => Promise.resolve({ plugins: { value: app.settings, problem: app.problem }, file: { name: 'settings.json' } }),
  saveSettings: ({ plugins }: { plugins: PluginChanges }) => {
    app.saves++;
    if (app.refused === null) app.settings = plugins;
    return Promise.resolve({ refused: app.refused });
  },
}));
vi.mock('../../../../src/main/plugins/in-force', () => {
  const off = (name: string): boolean => name in app.settings && app.settings[name].enabled === false;
  const lacks = ({ requires }: Shape): boolean => requires !== undefined && off(requires);
  const read = (): { name: string; manifest: { window: object | null } }[] => Object.entries(app.plugins).map(([name, { window }]) => ({ name, manifest: { window: window ? {} : null } }));
  return {
    NO_SUCH_PLUGIN: 'no such plugin',
    readAndTell: () => Promise.resolve(),
    readPluginsAgain: () => Promise.resolve(true),
    pluginsReadNow: read,
    pluginsSwitchedOffNow: () => Object.keys(app.plugins).filter(off),
    pluginsInForceNow: () => read().filter(({ name }) => !off(name) && !lacks(app.plugins[name])),
    pluginsLeftOutNow: () => [...Object.entries(app.mistakes).map(([name, why]) => ({ name, why })), ...Object.entries(app.plugins).filter(([name, shape]) => !off(name) && lacks(shape)).map(([name, { requires }]) => ({ name, why: `it requires ${requires}, which is switched off` }))],
  };
});

import { answerPluginCommand, registerPluginCommand } from '../../../../src/main/plugins/command';

registerPluginCommand((() => {
  if (!app.window) return null;
  const send = (_channel: string, { id, name, load }: PluginAsk): void => {
    app.asks.push({ name, load });
    if (app.silent) return;
    queueMicrotask(() => handlers.get('plugins:asked')!({}, id, app.answer));
  };
  return { isDestroyed: () => false, webContents: { send, isLoading: () => true, isLoadingMainFrame: () => app.loading !== null, once: (_event: string, run: () => void) => app.loading?.push(run) } };
}) as unknown as Parameters<typeof registerPluginCommand>[0]);

const plugin = (act: 'status' | 'reload' | 'on' | 'off', name = 'acme/draft'): ReturnType<typeof answerPluginCommand> => answerPluginCommand({ act, plugin: name });

beforeEach(() => {
  Object.assign(app, {
    plugins: { 'acme/draft': { window: true }, 'acme/leaning': { window: true, requires: 'acme/draft' }, 'acme/links': { window: false } },
    mistakes: { 'acme/broken': 'plugin.json is not JSON' },
    settings: {},
    problem: null,
    refused: null,
    saves: 0,
    window: true,
    withoutWindowCode: false,
    loading: null,
    silent: false,
    asks: [],
    answer: { problem: null, problems: {} },
  });
});

describe('claude-ui plugin list and status', () => {
  it('list every plugin by name with its state and what is wrong with it', async () => {
    app.settings = { 'acme/links': { enabled: false } };
    app.answer = { problem: null, problems: { 'acme/draft': ['acme/draft threw in activate: half done'] } };
    expect(await answerPluginCommand({ act: 'list', plugin: null })).toEqual({
      ok: true,
      lines: ['acme/broken   not in force  plugin.json is not JSON', 'acme/draft    on  threw in activate: half done', 'acme/leaning  on', 'acme/links    off'],
    });
  });

  it('say of one plugin whether it is on, off or not in force, and what is wrong with it', async () => {
    app.settings = { 'acme/links': { enabled: false } };
    expect(await plugin('status')).toEqual({ ok: true, lines: ['acme/draft is on.'] });
    expect(await plugin('status', 'acme/links')).toEqual({ ok: true, lines: ['acme/links is off.'] });
    expect(await plugin('status', 'acme/broken')).toEqual({ ok: true, lines: ['acme/broken is not in force: plugin.json is not JSON'] });
    app.answer = { problem: null, problems: { 'acme/draft': ['acme/draft threw in activate: half done'] } };
    expect(await plugin('status')).toEqual({ ok: true, lines: ['acme/draft is on, with a problem:', '  acme/draft threw in activate: half done'] });
  });

  it('refuse a name no plugin has', async () => {
    app.mistakes['acme/gone'] = 'no such plugin';
    expect(await plugin('status', 'acme/gone')).toEqual({ ok: false, lines: ['No plugin is named acme/gone. See them all with: claude-ui plugin list'] });
  });
});

describe('claude-ui plugin reload', () => {
  it('has the window load it afresh, and says whether it did', async () => {
    expect(await plugin('reload')).toEqual({ ok: true, lines: ['acme/draft is loaded.'] });
    expect(app.asks).toEqual([{ name: 'acme/draft', load: 'afresh' }]);
    app.answer = { problem: 'acme/draft threw in activate: half done', problems: {} };
    expect(await plugin('reload')).toEqual({ ok: false, lines: ['acme/draft is not loaded: threw in activate: half done'] });
  });

  it('never switches on one that is off, and names what does', async () => {
    app.settings = { 'acme/draft': { enabled: false } };
    expect(await plugin('reload')).toEqual({ ok: false, lines: ['acme/draft is off. Switch it on with: claude-ui plugin on acme/draft'] });
    expect([app.asks, app.saves]).toEqual([[], 0]);
  });

  it('says why where there is nothing it can load', async () => {
    expect(await plugin('reload', 'acme/broken')).toEqual({ ok: false, lines: ['acme/broken is not in force: plugin.json is not JSON'] });
    expect(await plugin('reload', 'acme/links')).toEqual({ ok: true, lines: ['acme/links is on. It has no window code to load.'] });
    app.window = false;
    expect(await plugin('reload')).toEqual({ ok: false, lines: ['acme/draft is not loaded: claude-ui has no window open.'] });
  });
});

describe('the window claude-ui plugin asks', () => {
  it('is asked once its page has loaded', async () => {
    const loading: (() => void)[] = [];
    app.loading = loading;
    const asked = plugin('reload');
    await vi.waitFor(() => expect(loading).toHaveLength(1));
    expect(app.asks).toEqual([]);
    loading[0]();
    expect(await asked).toEqual({ ok: true, lines: ['acme/draft is loaded.'] });
  });

  it('is not waited for longer than the command waits', async () => {
    vi.useFakeTimers();
    app.silent = true;
    const asked = plugin('reload');
    await vi.advanceTimersByTimeAsync(8000);
    vi.useRealTimers();
    expect(await asked).toEqual({ ok: false, lines: ["acme/draft is not loaded: claude-ui's window did not answer within 8 seconds."] });
  });

  it('leaves unknown whether window code is loaded where it runs none', async () => {
    app.withoutWindowCode = true;
    const line = "Whether window code is loaded is not known: claude-ui was started without the plugins' window code, since its window had stopped responding.";
    expect(await plugin('status')).toEqual({ ok: true, lines: ['acme/draft is on.', line] });
    expect((await answerPluginCommand({ act: 'list', plugin: null })).lines.at(-1)).toBe(line);
    expect((await plugin('reload')).ok).toBe(false);
  });
});

describe('claude-ui plugin on and off', () => {
  it('off writes it beside the options, and names what went out along with it', async () => {
    app.settings = { 'acme/draft': { options: { days: 7 } } };
    expect(await plugin('off')).toEqual({ ok: true, lines: ['acme/draft is off.', 'Not in force without it: acme/leaning.'] });
    expect(app.settings).toEqual({ 'acme/draft': { options: { days: 7 }, enabled: false } });
  });

  it('on takes only that out again, and waits for the load', async () => {
    app.settings = { 'acme/draft': { options: { days: 7 }, enabled: false }, 'acme/links': { enabled: false } };
    expect(await plugin('on')).toEqual({ ok: true, lines: ['acme/draft is on.'] });
    expect(app.asks).toEqual([{ name: 'acme/draft', load: 'awaited' }]);
    await plugin('on', 'acme/links');
    expect(app.settings).toEqual({ 'acme/draft': { options: { days: 7 } } });
  });

  it('save nothing where it is so already', async () => {
    await plugin('on');
    app.settings = { 'acme/draft': { enabled: false } };
    await plugin('off');
    expect(app.saves).toBe(0);
  });

  it('leave a settings file with a mistake alone, and say why a save was refused', async () => {
    app.problem = 'acme/draft is not an object';
    expect(await plugin('off')).toEqual({ ok: false, lines: ['settings.json was not changed, since plugins in it has a mistake: acme/draft is not an object'] });
    expect(app.saves).toBe(0);
    Object.assign(app, { problem: null, refused: 'it names "plugins" more than once' });
    expect(await plugin('off')).toEqual({ ok: false, lines: ['settings.json was not changed: it names "plugins" more than once'] });
  });
});
