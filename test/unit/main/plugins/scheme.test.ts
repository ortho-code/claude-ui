import { describe, it, expect, beforeAll, vi } from 'vitest';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';

vi.mock('electron', async () => ({ ...(await import('../sessions/sessions-home')).electronStub, ipcMain: { handle: vi.fn() }, protocol: { handle: vi.fn(), registerSchemesAsPrivileged: vi.fn() } }));
vi.mock('../../../../src/main/logs/log', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/main/logs/log')>()),
  ...(await import('../sessions/sessions-home')).logStub,
}));
vi.mock('node:os', async () => (await import('../sessions/sessions-home')).osStub);

import { bundledPluginsDir } from '../../../../src/main/plugins/manifests';
import { pluginWindows, servePluginFile } from '../../../../src/main/plugins/scheme';
import { loadBase } from '../../../../src/shared/plugins/window';
import type { LoadedPlugin } from '../../../../src/main/plugins/runs';
import { testHome } from '../sessions/sessions-home';

const root = path.join(testHome, 'scheme-plugins');
const WINDOW = { entry: 'window.js', styles: [], api: 1 as const, start: false };

/** Plugin `name` read from its folder under `root`, with window code or without. */
function loaded(name: string, window: boolean): LoadedPlugin {
  const manifest = { name, version: '1.0.0', title: name, description: null, author: null, requires: [], recommends: [], needsYou: [], panels: [], views: [], options: [], window: window ? WINDOW : null, opens: window ? { file: ['*.txt'], page: false } : null, main: null, tokens: window ? ({ note: 'var(--accent)' } as Record<string, string>) : {}, sessionFields: [], sorts: [], marks: [], holds: null, groupings: [], nestings: [], links: { kinds: [], adds: [], records: [], run: null, interval: null, focus: null } };
  return { name, dir: path.join(root, name), manifest, revision: 'r1', unread: null, added: [], needsYou: [], views: { files: [], unread: [] }, options: {} };
}

const notepad = loaded('acme/notepad', true);
const plain = loaded('acme/plain', false);

beforeAll(async () => {
  await fs.mkdir(path.join(notepad.dir, 'lib'), { recursive: true });
  await fs.writeFile(path.join(notepad.dir, 'window.js'), 'export function activate() {}');
  await fs.writeFile(path.join(notepad.dir, 'lib', 'helper.js'), 'export const two = 2;');
  await fs.mkdir(plain.dir, { recursive: true });
  await fs.writeFile(path.join(plain.dir, 'window.js'), 'export function activate() {}');
  await fs.writeFile(path.join(root, 'secret.js'), 'outside');
});

describe('servePluginFile', () => {
  it('serves a file of a plugin with window code, and one below its folder, as JavaScript any origin may import', async () => {
    const module = await servePluginFile('claude-ui-plugin://acme/notepad/window.js', [notepad, plain]);
    expect(module.status).toBe(200);
    expect(module.headers.get('content-type')).toBe('text/javascript; charset=utf-8');
    expect(module.headers.get('access-control-allow-origin')).toBe('*');
    expect(await module.text()).toBe('export function activate() {}');
    expect(await (await servePluginFile('claude-ui-plugin://acme/notepad/lib/helper.js', [notepad])).text()).toBe('export const two = 2;');
  });

  it('serves the file on disk now under the address of each load, so a module and what it imports are taken afresh', async () => {
    const text = async (load: number): Promise<string> => (await servePluginFile(`${loadBase('claude-ui-plugin://acme/notepad/', load)}lib/helper.js`, [notepad])).text();
    expect(await text(1)).toBe('export const two = 2;');
    await fs.writeFile(path.join(notepad.dir, 'lib', 'helper.js'), 'export const two = 22;');
    expect(await text(2)).toBe('export const two = 22;');
    expect((await servePluginFile('claude-ui-plugin://acme/notepad/~2/..%2Fsecret.js', [notepad])).status).toBe(404);
  });

  it('serves nothing of a plugin without window code, of a plugin not given, or outside the plugin’s folder', async () => {
    expect((await servePluginFile('claude-ui-plugin://acme/plain/window.js', [notepad, plain])).status).toBe(404);
    expect((await servePluginFile('claude-ui-plugin://acme/notepad/window.js', [plain])).status).toBe(404);
    expect((await servePluginFile('claude-ui-plugin://acme/notepad/..%2Fsecret.js', [notepad])).status).toBe(404);
    expect((await servePluginFile('claude-ui-plugin://acme/notepad/missing.js', [notepad])).status).toBe(404);
  });
});

describe('pluginWindows', () => {
  it('tells of the plugins with window code alone, each with where its files are served', () => {
    expect(pluginWindows([notepad, plain])).toEqual([{ name: 'acme/notepad', title: 'acme/notepad', requires: [], recommends: [], unread: null, base: 'claude-ui-plugin://acme/notepad/', window: WINDOW, opens: { file: ['*.txt'], page: false }, bundled: false, panelTypes: [], main: false, tokens: { '--acme--notepad--note': 'var(--accent)' }, marks: [] }]);
  });

  it('marks a plugin in the folder of those the app ships as one it ships', () => {
    expect(pluginWindows([{ ...notepad, dir: path.join(bundledPluginsDir, 'acme', 'notepad') }])[0]?.bundled).toBe(true);
  });
});
