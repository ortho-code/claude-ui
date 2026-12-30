import { describe, it, expect, beforeEach, afterAll, vi } from 'vitest';
import { promises as fs, mkdirSync, writeFileSync } from 'node:fs';
import * as path from 'node:path';
import { readJsonc } from '../../../../src/main/config/jsonc';
import { PAGE, TICKET, ticketKinds, ticketsNeedsYou } from '../../../tickets';
import { renamingOf } from '../../../../src/main/config/full-names-move';
import { bundledViews } from '../../../renderer/support/views';

// A real folder, so settings.json, the old settings.local.json and meta.json are read from disk as main reads them.
const { dataDir, logged } = vi.hoisted(() => {
  const { mkdtempSync } = require('node:fs') as typeof import('node:fs');
  const { tmpdir } = require('node:os') as typeof import('node:os');
  const { join } = require('node:path') as typeof import('node:path');
  return { dataDir: mkdtempSync(join(tmpdir(), 'claude-ui-settings-')), logged: [] as string[] };
});

vi.mock('electron', () => ({
  app: { getPath: () => dataDir, setPath: () => {}, getVersion: () => '0.4.0' },
  ipcMain: { handle: () => {}, on: () => {} },
}));
vi.mock('../../../../src/main/logs/log', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/main/logs/log')>()),
  log: (level: string, area: string, message: string) => logged.push(`${level} ${area} ${message}`),
  logOnce: (level: string, area: string, message: string) => logged.push(`${level} ${area} ${message}`),
}));

const configRoot = path.join(dataDir, 'config');
const settingsFile = path.join(configRoot, 'settings.json');
const localFile = path.join(configRoot, 'settings.local.json');
const metaFile = path.join(dataDir, 'meta.json');
const json = async (file: string): Promise<unknown> => JSON.parse(await fs.readFile(file, 'utf8'));
/** A config file's value, read as the config folder's format, comments and all. */
const jsonc = async (file: string): Promise<unknown> => {
  const read = readJsonc(await fs.readFile(file, 'utf8'));
  return read.ok ? read.json : read.error;
};
const defaults = { launchFlags: '', runningSessionsAtLaunch: 'cold', undoRunning: 'start', locale: '', strength: ['waiting', 'busy', 'background', 'needs-you', 'ready', 'closed'], looks: {}, needsYou: {}, views: {}, plugins: {}, openers: {}, grouping: 'claude-ui/groups/group', nesting: 'claude-ui/parents/work', unavailableItems: 'hide', sessionActions: {} };
const text = (file: string): Promise<string> => fs.readFile(file, 'utf8');
const gone = (file: string): Promise<void> => expect(fs.access(file)).rejects.toThrow();
const moves = async (): Promise<unknown> => ((await json(metaFile)) as { moved: unknown }).moved;

/** Every module afresh, the kinds of link given again as main's start-up gives them. */
async function resetModules(): Promise<void> {
  vi.resetModules();
  (await import('../../../tickets')).registerMainKinds();
}

/** The module afresh, as a launch has it: nothing read yet, nothing moved this run. */
const fresh = async (): Promise<typeof import('../../../../src/main/config/settings')> => {
  await resetModules();
  return import('../../../../src/main/config/settings');
};

/** A launch: the module afresh, registered, so its moves run before its first read. */
const launch = async (): Promise<typeof import('../../../../src/main/config/settings')> => {
  const settings = await fresh();
  settings.registerSettings(
    () => null,
    () => Promise.resolve(ticketsNeedsYou()),
    () => Promise.resolve(bundledViews()),
  );
  return settings;
};

beforeEach(async () => {
  logged.length = 0;
  await fs.rm(dataDir, { recursive: true, force: true });
  mkdirSync(configRoot, { recursive: true });
});
afterAll(() => fs.rm(dataDir, { recursive: true, force: true }));

describe('reading the settings', () => {
  it('takes settings.json over the default, for a session’s start too', async () => {
    writeFileSync(settingsFile, '{\n  // mine\n  "launchFlags": "--mine",\n}\n');
    const settings = await fresh();
    expect((await settings.readSettings()).launchFlags).toEqual({ value: '--mine', problem: null });
    expect(await settings.settingsNow()).toEqual({ ...defaults, launchFlags: '--mine' });
  });

  it('numbers each read in the order reads start, so one started before a save is numbered below the save’s answer', async () => {
    const settings = await fresh();
    const first = await settings.readSettings();
    const startedBefore = settings.readSettings();
    const saved = await settings.saveSettings({ undoRunning: 'cold' });
    const before = await startedBefore;
    expect(first.read).toBe(1);
    expect(before.read).toBeGreaterThan(first.read);
    expect(saved.view.read).toBeGreaterThan(before.read);
    expect(saved.view.undoRunning.value).toBe('cold');
  });

  it('keeps what the file last read in force while it does not parse, and drops it once the file is gone', async () => {
    const settings = await fresh();
    writeFileSync(settingsFile, '{ "launchFlags": "--mine" }\n');
    expect((await settings.readSettings()).launchFlags.value).toBe('--mine');
    writeFileSync(settingsFile, '{ "launchFlags": "--mi');
    const broken = await settings.readSettings();
    expect(broken.launchFlags.value).toBe('--mine');
    expect(broken.file).toMatchObject({ status: 'unparsable' });
    await fs.rm(settingsFile);
    expect((await settings.readSettings()).launchFlags).toEqual({ value: '', problem: null });
  });

  it('logs what is wrong once per change, and never a flag’s value', async () => {
    writeFileSync(settingsFile, '{ "launchFlags": "update --secret-value", "lanchFlags": 1 }\n');
    const settings = await fresh();
    await settings.readSettings();
    await settings.readSettings();
    const lines = logged.filter((line) => line.includes(' settings '));
    expect(lines).toEqual(['warn settings settings.json: "lanchFlags" is not a setting the app has.; launchFlags in settings.json is not used, Settings says why']);
    expect(lines.join()).not.toContain('secret');
    writeFileSync(settingsFile, '{}\n');
    await settings.readSettings();
    expect(logged.at(-1)).toBe('info settings the settings file read without a mistake');
  });

  it('logs a needsYou with an entry left out, the others used', async () => {
    writeFileSync(settingsFile, `{ "needsYou": { "app.nope": { "enabled": false }, "${TICKET}.done": { "enabled": false } } }\n`);
    const settings = await launch();
    const view = await settings.readSettings();
    expect(view.needsYouRegistry?.types.find((type) => type.id === `${TICKET}.done`)?.enabled).toBe(false);
    expect(logged.filter((line) => line.startsWith('warn settings '))).toEqual(['warn settings needsYou in settings.json has entries that are not used, Settings says why']);
  });
});

describe('saving from Settings', () => {
  it('writes settings.json as an edit of its text, keeping what a person wrote there', async () => {
    writeFileSync(settingsFile, '{\n  // mine\n  "launchFlags": "--mine",\n  "undoRunning": "start"\n}\n');
    const settings = await fresh();
    const saved = await settings.saveSettings({ launchFlags: '--allowedTools Grep' });
    expect(saved.refused).toBeNull();
    expect(saved.view.launchFlags).toEqual({ value: '--allowedTools Grep', problem: null });
    expect(await text(settingsFile)).toBe('{\n  // mine\n  "launchFlags": "--allowedTools Grep",\n  "undoRunning": "start"\n}\n');
  });

  it('tells those listening once a save is written, the plugins setting then read from the file, and nothing for a save refused', async () => {
    const settings = await fresh();
    const heard: unknown[] = [];
    settings.onSettingsSaved(() => void settings.pluginSettings().then((plugins) => heard.push(plugins)));
    await settings.saveSettings({ plugins: { 'acme/tickets': { enabled: false } } });
    await settings.saveSettings({ locale: 'not a language' });
    await vi.waitFor(() => expect(heard).toEqual([{ 'acme/tickets': { enabled: false } }]));
  });

  it('edits one entry of needsYou alone, keeping the comments around the others', async () => {
    writeFileSync(settingsFile, '{\n  "needsYou": {\n    // keep me\n    "ticket.dropped": { "enabled": false },\n    // and me\n    "ticket.done": { "enabled": false }\n  }\n}\n');
    const settings = await fresh();
    const saved = await settings.saveSettings({ needsYou: { 'ticket.dropped': { enabled: false }, 'ticket.done': {} } });
    expect(saved.refused).toBeNull();
    expect(await text(settingsFile)).toBe('{\n  "needsYou": {\n    // keep me\n    "ticket.dropped": { "enabled": false },\n    // and me\n    "ticket.done": {}\n  }\n}\n');
  });

  it('makes settings.json when there is none, holding only what differs from the default', async () => {
    const settings = await fresh();
    await settings.saveSettings({ launchFlags: '', runningSessionsAtLaunch: 'cold', undoRunning: 'cold' });
    expect(await json(settingsFile)).toEqual({ undoRunning: 'cold' });
  });

  it('writes nothing for a save that changes nothing', async () => {
    const settings = await fresh();
    const saved = await settings.saveSettings({ launchFlags: '', runningSessionsAtLaunch: 'cold', undoRunning: 'start' });
    expect(saved.refused).toBeNull();
    await gone(settingsFile);
  });

  it('refuses a value the setting may not hold, writing nothing', async () => {
    const settings = await fresh();
    const saved = await settings.saveSettings({ launchFlags: '--resume other' });
    expect(saved.refused).toBe("--resume can't be set here — claude-ui decides which session a tab resumes.");
    await gone(settingsFile);
  });

  it('refuses to write over a settings.json a person left not parsing, saying where it goes wrong', async () => {
    writeFileSync(settingsFile, '{ "launchFlags": "--a"\n "x": 1 }\n');
    const settings = await fresh();
    const saved = await settings.saveSettings({ launchFlags: '--b' });
    expect(saved.refused).toBe('settings.json does not parse, so it was not written: expected a comma at line 2, column 2');
    expect(await text(settingsFile)).toBe('{ "launchFlags": "--a"\n "x": 1 }\n');
  });

  it('names a key settings.json names more than once, and refuses a save that would write it, writing nothing', async () => {
    writeFileSync(settingsFile, '{\n  "undoRunning": "start",\n  "undoRunning": "cold"\n}\n');
    const settings = await fresh();
    const view = await settings.readSettings();
    expect(view.undoRunning.value).toBe('cold');
    expect(view.notes).toEqual(['settings.json names "undoRunning" more than once: the last is the one read, and Settings refuses a save that would change it until only one is left.']);
    const saved = await settings.saveSettings({ undoRunning: 'start' });
    expect(saved.refused).toBe('settings.json names "undoRunning" more than once, so nothing was saved: leave one of each, then save again.');
    expect(await text(settingsFile)).toBe('{\n  "undoRunning": "start",\n  "undoRunning": "cold"\n}\n');
  });

  it('refuses to write into a settings.json a person left holding no object, saying so', async () => {
    writeFileSync(settingsFile, '[]\n');
    const settings = await fresh();
    const saved = await settings.saveSettings({ launchFlags: '--b' });
    expect(saved.refused).toBe('settings.json has to hold one object, { … }, so it was not written');
    expect(await text(settingsFile)).toBe('[]\n');
  });
});

describe('a new settings.json', () => {
  it('is written by a launch that finds none, every setting at its default under a line saying what it is', async () => {
    const settings = await launch();
    await settings.readSettings();
    expect(await text(settingsFile)).toBe(
      [
        '{',
        '  // Flags added to every session the app starts, as you would type them',
        '  "launchFlags": "",',
        '  // What a launch does with the sessions that were running when the app closed: "cold" brings their tabs back without starting them, "start" starts them again; either way they are marked as needing you, unless "needsYou" below switches "app.was-running" off',
        '  "runningSessionsAtLaunch": "cold",',
        '  // What Undo of a close or a finish does with a tab whose claude that close or finish ended: "start" starts claude again in it, "cold" brings it back without starting it; any other tab comes back cold either way',
        '  "undoRunning": "start",',
        '  // The language the app formats times and dates in, such as "en-GB" or "nl-NL", or "" for the system\'s; a time field follows it from the next launch',
        '  "locale": "",',
        '  // Which state a session\'s dot shows when several hold, the first that holds: every status once, "needs-you" for every needs-you category not named, and any category, such as "back-to-work", named on its own where it should rank',
        '  "strength": ["waiting", "busy", "background", "needs-you", "ready", "closed"],',
        '  // How a status, "needs-you", a needs-you category or type is drawn, by its id, such as "finish-up": { "colour": "green" }: "colour" a name such as "peach" or "#rrggbb", "mark" "dot", "ring", "spinner" or an icon\'s name, "core" a colour inside a spinner, "pulse" true or false, and "looksLike" another id whose look it takes for the rest',
        '  "looks": {},',
        '  // What a menu does with an item that cannot be done now: "hide" leaves it out, "dim" shows it dimmed with why in its tooltip',
        '  "unavailableItems": "hide",',
        '  // How a session\'s actions are reshaped, as its menu shows them: "places" in your order, each { "id", "items", "rule" }, a place of your own by an id of yours, the items it names moved into it in that order and "*" for its own other items; "hidden" the items taken out, such as "hidden": ["scheduled"]; an item named nowhere stays in its place',
        '  "sessionActions": {},',
        '  // What you change of the needs-you categories and types, by id, such as "finish-up": { "enabled": false }: a category its "label", "order" and "enabled", a type its "label", "category" and "enabled", and a type of a kind of link its "roles", of the roles that kind has',
        '  "needsYou": {},',
        '  // What you change of the views the app and its plugins ship, by id, such as "claude-ui/views/recent": { "name": "Lately" }: a view\'s "name" and "query", one without sections its "groupBy", "sort", "nest" and "floats", and a section by its id in "sections", such as "claude-ui/views/now": { "sections": { "not-now": { "name": "Later" } } }',
        '  "views": {},',
        '  // What you change of the plugins, the app\'s and those in plugins/<vendor>/ in this folder, by the plugin\'s name, its vendor\'s and its own, such as "<vendor>/<name>": { "enabled": false }, which switches it off: its kinds of link and their marks go, and come back with its links when it is switched on again; and its own options, under "options"',
        '  "plugins": {},',
        '  // Which plugin opens what is pressed, over the app\'s own, by the kind, "file" or "page", such as "file": "acme/notepad"; a kind not named opens with the app\'s own',
        '  "openers": {},',
        '  // Which grouping the session list and the tab bar draw between a project and its sessions, by its full name, such as "claude-ui/groups/group"; one no plugin in use declares draws none',
        '  "grouping": "claude-ui/groups/group",',
        '  // Which nesting the session list draws sessions under their heads by, in a view that nests, by its full name, such as "claude-ui/parents/work"; one no plugin in use declares nests nothing',
        '  "nesting": "claude-ui/parents/work"',
        '}',
        '',
      ].join('\n'),
    );
    expect(logged).toContain('info settings settings.json written with every setting at its default, since there was none');
  });

  it('is not written over a settings.json that is there, even one that does not parse', async () => {
    writeFileSync(settingsFile, '{ "undoRunning": "col');
    const settings = await launch();
    await settings.readSettings();
    expect(await text(settingsFile)).toBe('{ "undoRunning": "col');
  });

  it('is written again at the next launch after settings.json is taken away', async () => {
    let settings = await launch();
    await settings.readSettings();
    await fs.rm(settingsFile);
    settings = await launch();
    expect((await settings.readSettings()).undoRunning.value).toBe('start');
    expect(await jsonc(settingsFile)).toEqual(defaults);
  });
});

describe('the move from meta.json', () => {
  const metaWith = (fields: Record<string, unknown>): void => writeFileSync(metaFile, JSON.stringify({ version: 3, appVersion: '0.4.0', ...fields }));

  it('moves the flags an older build kept into settings.json, once, and leaves meta’s copy where it was', async () => {
    metaWith({ settings: { launchFlags: '--allowedTools Grep,Glob' } });
    let settings = await launch();
    expect((await settings.readSettings()).launchFlags.value).toBe('--allowedTools Grep,Glob');
    expect(await jsonc(settingsFile)).toEqual({ ...defaults, launchFlags: '--allowedTools Grep,Glob' });
    expect(((await json(metaFile)) as { settings: unknown }).settings).toEqual({ launchFlags: '--allowedTools Grep,Glob' });
    expect(await moves()).toContain('launchFlags');
    // The flags taken out of settings.json by hand stay out: the next launch must not bring them back.
    await fs.rm(settingsFile);
    settings = await launch();
    expect((await settings.readSettings()).launchFlags.value).toBe('');
  });

  it('leaves alone flags settings.json already holds', async () => {
    metaWith({ settings: { launchFlags: '--old' } });
    writeFileSync(settingsFile, '{ "launchFlags": "--newer" }\n');
    const settings = await launch();
    expect((await settings.readSettings()).launchFlags.value).toBe('--newer');
  });

  it('writes nothing over the starter for the default, and still records the move', async () => {
    metaWith({});
    const settings = await launch();
    await settings.readSettings();
    expect(await jsonc(settingsFile)).toEqual(defaults);
    expect(await moves()).toContain('launchFlags');
  });

  it('replaces default flags the file gives, whether the starter wrote them or a person did', async () => {
    metaWith({ settings: { launchFlags: '--old' } });
    writeFileSync(settingsFile, '{ "launchFlags": "" }\n');
    const settings = await launch();
    expect((await settings.readSettings()).launchFlags.value).toBe('--old');
  });

  it('leaves alone flags settings.json gives that cannot be used', async () => {
    metaWith({ settings: { launchFlags: '--old' } });
    writeFileSync(settingsFile, '{ "launchFlags": 42 }\n');
    const settings = await launch();
    await settings.readSettings();
    expect(await text(settingsFile)).toBe('{ "launchFlags": 42 }\n');
  });
});

describe("the move of the views' bare ids to the views plugin's", () => {
  it('renames an entry of views naming a view the app shipped by its bare id, once, leaving any other entry as it is', async () => {
    writeFileSync(settingsFile, '{ "views": { "recent": { "name": "Lately" }, "everything": { "name": "All" } } }\n');
    const settings = await launch();
    await settings.readSettings();
    expect(await jsonc(settingsFile)).toEqual({ views: { everything: { name: 'All' }, 'claude-ui/views/recent': { name: 'Lately' } } });
    expect(await moves()).toContain('viewIds');
  });

  it('keeps an entry the file gives by the full id already over the bare one, which it takes out', async () => {
    writeFileSync(settingsFile, '{ "views": { "now": { "name": "Old" }, "claude-ui/views/now": { "name": "New" } } }\n');
    const settings = await launch();
    await settings.readSettings();
    expect(await jsonc(settingsFile)).toEqual({ views: { 'claude-ui/views/now': { name: 'New' } } });
  });
});

describe("the move of what names a plugin's kind, needs-you type or category bare to its full name", () => {
  const renaming = (): ReturnType<typeof renamingOf> => renamingOf(ticketKinds, ['acme/tickets/ticket.done']);

  it('renames sessionActions, the views, needsYou and the app’s data once, and a second launch changes nothing', async () => {
    writeFileSync(settingsFile, '{ "sessionActions": { "places": [{ "id": "mine", "items": ["fork", "ticket"] }], "hidden": ["page"] }, "views": { "acme/tickets/blocked": { "query": "ticket.state:blocked  fix" } }, "needsYou": { "ticket.done": { "enabled": false } } }\n');
    writeFileSync(metaFile, JSON.stringify({ version: 3, heldLinks: { s1: [{ kind: 'ticket', url: 'https://tickets.acme.test/T-1' }] }, ui: { query: 'has:ticket' } }));
    const settings = await fresh();
    await settings.moveToFullNames(renaming());
    expect(await jsonc(settingsFile)).toEqual({ sessionActions: { places: [{ id: 'mine', items: ['fork', TICKET] }], hidden: [PAGE] }, views: { 'acme/tickets/blocked': { query: `${TICKET}.state:blocked  fix` } }, needsYou: { 'acme/tickets/ticket.done': { enabled: false } } });
    const meta = (await json(metaFile)) as { heldLinks: unknown; ui: { query: string }; moved: string[] };
    expect(meta.heldLinks).toEqual({ s1: [{ kind: TICKET, url: 'https://tickets.acme.test/T-1' }] });
    expect(meta.ui.query).toBe(`has:${TICKET}`);
    expect(meta.moved).toContain('pluginFullNames');
    writeFileSync(settingsFile, '{ "sessionActions": { "hidden": ["ticket"] } }\n');
    await (await fresh()).moveToFullNames(renaming());
    expect(await jsonc(settingsFile)).toEqual({ sessionActions: { hidden: ['ticket'] } });
  });

  it('runs where a build that renamed the kinds alone marked its move, renaming the needs-you types', async () => {
    writeFileSync(settingsFile, '{ "needsYou": { "ticket.done": { "enabled": false } } }\n');
    writeFileSync(metaFile, JSON.stringify({ version: 3, moved: ['fullNames'] }));
    await (await fresh()).moveToFullNames(renaming());
    expect(await jsonc(settingsFile)).toEqual({ needsYou: { 'acme/tickets/ticket.done': { enabled: false } } });
  });

  it('leaves the move for a later launch while settings.json does not parse', async () => {
    writeFileSync(settingsFile, '{ "sessionActions": ');
    await (await fresh()).moveToFullNames(renaming());
    expect(await moves()).not.toContain('pluginFullNames');
  });
});

describe("the move of the note's names to the notes plugin's", () => {
  const NOTE = 'claude-ui/notes/note';

  it('renames has:note, a section hiding note and the Add note… item once, never a free word note or is:note, and a second launch changes nothing', async () => {
    writeFileSync(settingsFile, '{ "sessionActions": { "places": [{ "id": "organise", "items": ["note", "pin"] }], "hidden": ["note"] }, "views": { "mine": { "query": "has:note note is:note", "sections": { "a": { "hides": ["note", "pin"] } } } }, "needsYou": { "acme/x.y": { "when": "-has:note" } } }\n');
    writeFileSync(metaFile, JSON.stringify({ version: 3, ui: { query: 'has:note,pr fix' }, needsYouSeen: { 'acme/x.y': { query: 'has:note\n-has:note', pairs: {} } } }));
    const settings = await fresh();
    await settings.moveNoteNames();
    expect(await jsonc(settingsFile)).toEqual({
      sessionActions: { places: [{ id: 'organise', items: [NOTE, 'pin'] }], hidden: [NOTE] },
      views: { mine: { query: `has:${NOTE} note is:note`, sections: { a: { hides: [NOTE, 'pin'] } } } },
      needsYou: { 'acme/x.y': { when: `-has:${NOTE}` } },
    });
    const meta = (await json(metaFile)) as { ui: { query: string }; needsYouSeen: unknown; moved: string[] };
    expect(meta.ui.query).toBe(`has:${NOTE},pr fix`);
    expect(meta.needsYouSeen).toEqual({ 'acme/x.y': { query: `has:${NOTE}\n-has:${NOTE}`, pairs: {} } });
    expect(meta.moved).toContain('noteNames');
    writeFileSync(settingsFile, '{ "sessionActions": { "hidden": ["note"] } }\n');
    await (await fresh()).moveNoteNames();
    expect(await jsonc(settingsFile)).toEqual({ sessionActions: { hidden: ['note'] } });
  });

  it("leaves an id a plugin's own kind or needs-you type has as note, which the full-names move left bare, as it is", async () => {
    writeFileSync(settingsFile, '{ "needsYou": { "note": { "enabled": false }, "acme/x.y": { "category": "note" } }, "looks": { "note": { "looksLike": "note" } }, "strength": ["note"] }\n');
    writeFileSync(metaFile, JSON.stringify({ version: 3, heldLinks: { s1: [{ kind: 'note', url: 'https://acme.test/1' }] }, needsYouSeen: { note: { query: 'is:running', pairs: {} } } }));
    await (await fresh()).moveNoteNames();
    expect(await jsonc(settingsFile)).toEqual({ needsYou: { note: { enabled: false }, 'acme/x.y': { category: 'note' } }, looks: { note: { looksLike: 'note' } }, strength: ['note'] });
    const meta = (await json(metaFile)) as { heldLinks: unknown; needsYouSeen: unknown };
    expect(meta.heldLinks).toEqual({ s1: [{ kind: 'note', url: 'https://acme.test/1' }] });
    expect(meta.needsYouSeen).toEqual({ note: { query: 'is:running', pairs: {} } });
  });

  it('leaves the move for a later launch while settings.json does not parse', async () => {
    writeFileSync(settingsFile, '{ "views": ');
    await (await fresh()).moveNoteNames();
    expect(await moves()).not.toContain('noteNames');
  });
});

describe("the move of the pin's names to the pins plugin's", () => {
  const PINNED = 'claude-ui/pins/pinned';
  const PIN = 'claude-ui/pins/pin';

  it('renames is:pinned, a section hiding pin and the pin item once, never a free word pinned or has:pinned, and a second launch changes nothing', async () => {
    writeFileSync(settingsFile, '{ "sessionActions": { "places": [{ "id": "organise", "items": ["pin", "mark-read"] }], "hidden": ["pin"] }, "views": { "mine": { "query": "is:pinned pinned has:pinned", "floats": "is:pinned", "sections": { "a": { "hides": ["pin", "worktree"] } } } }, "needsYou": { "acme/x.y": { "when": "-is:pinned" } } }\n');
    writeFileSync(metaFile, JSON.stringify({ version: 3, ui: { query: 'is:pinned,running fix' }, needsYouSeen: { 'acme/x.y': { query: 'is:pinned\n-is:pinned', pairs: {} } } }));
    await (await fresh()).movePinNames();
    expect(await jsonc(settingsFile)).toEqual({
      sessionActions: { places: [{ id: 'organise', items: [PIN, 'mark-read'] }], hidden: [PIN] },
      views: { mine: { query: `is:${PINNED} pinned has:pinned`, floats: `is:${PINNED}`, sections: { a: { hides: [PIN, 'worktree'] } } } },
      needsYou: { 'acme/x.y': { when: `-is:${PINNED}` } },
    });
    const meta = (await json(metaFile)) as { ui: { query: string }; needsYouSeen: unknown; moved: string[] };
    expect(meta.ui.query).toBe(`is:${PINNED},running fix`);
    expect(meta.needsYouSeen).toEqual({ 'acme/x.y': { query: `is:${PINNED}\n-is:${PINNED}`, pairs: {} } });
    expect(meta.moved).toContain('pinNames');
    writeFileSync(settingsFile, '{ "sessionActions": { "hidden": ["pin"] } }\n');
    await (await fresh()).movePinNames();
    expect(await jsonc(settingsFile)).toEqual({ sessionActions: { hidden: ['pin'] } });
  });

  it("leaves an id a plugin's own kind or needs-you type has as pin or pinned, which the full-names move left bare, as it is", async () => {
    writeFileSync(settingsFile, '{ "needsYou": { "pinned": { "enabled": false }, "acme/x.y": { "category": "pin" } }, "looks": { "pin": { "looksLike": "pin" } }, "strength": ["pinned"] }\n');
    await (await fresh()).movePinNames();
    expect(await jsonc(settingsFile)).toEqual({ needsYou: { pinned: { enabled: false }, 'acme/x.y': { category: 'pin' } }, looks: { pin: { looksLike: 'pin' } }, strength: ['pinned'] });
  });

  it('leaves the move for a later launch while settings.json does not parse', async () => {
    writeFileSync(settingsFile, '{ "views": ');
    await (await fresh()).movePinNames();
    expect(await moves()).not.toContain('pinNames');
  });
});

describe("the move of the open tabs' field to the tabs plugin's", () => {
  const OPEN = 'claude-ui/tabs/open';

  it('renames is:working in a query and the filter left typed once, never a free word working or another field, and a second launch changes nothing', async () => {
    writeFileSync(settingsFile, '{ "views": { "mine": { "query": "is:working working status:working", "floats": "-is:working" } } }\n');
    writeFileSync(metaFile, JSON.stringify({ version: 3, ui: { query: 'is:working,running fix' } }));
    await (await fresh()).moveTabOpenNames();
    expect(await jsonc(settingsFile)).toEqual({ views: { mine: { query: `is:${OPEN} working status:working`, floats: `-is:${OPEN}` } } });
    const meta = (await json(metaFile)) as { ui: { query: string }; moved: string[] };
    expect(meta.ui.query).toBe(`is:${OPEN},running fix`);
    expect(meta.moved).toContain('tabOpenNames');
    writeFileSync(settingsFile, '{ "views": { "mine": { "query": "is:working" } } }\n');
    await (await fresh()).moveTabOpenNames();
    expect(await jsonc(settingsFile)).toEqual({ views: { mine: { query: 'is:working' } } });
  });
});

describe("the move of the older-copy mark's name to the history plugin's", () => {
  const OLDER_COPY = 'claude-ui/history/older-copy';

  it('renames a section hiding superseded once, never the word in a query, and a second launch changes nothing', async () => {
    writeFileSync(settingsFile, '{ "views": { "mine": { "query": "superseded", "sections": { "a": { "hides": ["superseded", "worktree"] } } } } }\n');
    await (await fresh()).moveOlderCopyNames();
    expect(await jsonc(settingsFile)).toEqual({ views: { mine: { query: 'superseded', sections: { a: { hides: [OLDER_COPY, 'worktree'] } } } } });
    expect(await moves()).toContain('olderCopyNames');
    writeFileSync(settingsFile, '{ "views": { "mine": { "sections": { "a": { "hides": ["superseded"] } } } } }\n');
    await (await fresh()).moveOlderCopyNames();
    expect(await jsonc(settingsFile)).toEqual({ views: { mine: { sections: { a: { hides: ['superseded'] } } } } });
  });

  it('leaves the move for a later launch while settings.json does not parse', async () => {
    writeFileSync(settingsFile, '{ "views": ');
    await (await fresh()).moveOlderCopyNames();
    expect(await moves()).not.toContain('olderCopyNames');
  });
});

describe("the move of GitHub's settings into the github plugin's options", () => {
  it("writes prStatus off as ask and approvals as a list into the plugin's options, once, and takes both out of the file", async () => {
    writeFileSync(settingsFile, '{ "prStatus": false, "approvals": { "acme/app": 2 } }\n');
    const settings = await launch();
    await settings.readSettings();
    expect(await jsonc(settingsFile)).toEqual({ plugins: { 'claude-ui/github': { options: { ask: false, approvals: [{ repository: 'acme/app', count: 2 }] } } } });
    expect(await moves()).toContain('githubSettings');
  });

  it('keeps an option the plugin is given already over the one the move would write', async () => {
    writeFileSync(settingsFile, '{ "prStatus": false, "plugins": { "claude-ui/github": { "options": { "ask": true } } } }\n');
    const settings = await launch();
    await settings.readSettings();
    expect(await jsonc(settingsFile)).toEqual({ plugins: { 'claude-ui/github': { options: { ask: true } } } });
  });

  it('moves them from an older settings.local.json too, over the ones settings.json gives', async () => {
    writeFileSync(settingsFile, '{ "approvals": { "acme/app": 3 } }\n');
    writeFileSync(localFile, '{ "prStatus": false, "approvals": { "acme/app": 2 } }\n');
    const settings = await launch();
    await settings.readSettings();
    expect(await jsonc(settingsFile)).toEqual({ plugins: { 'claude-ui/github': { options: { ask: false, approvals: [{ repository: 'acme/app', count: 2 }] } } } });
  });
});

describe("the move of set aside's settings into the set-aside plugin's options", () => {
  it("writes each of the four as the option it became into the plugin's options, once, and takes them out of the file", async () => {
    writeFileSync(settingsFile, '{ "launchFlags": "--mine", "setAsideRunning": "keep", "setAsideNews": "wait", "setAside": ["in 2h", "whenever"], "setAsideTime": "08:30" }\n');
    const settings = await launch();
    await settings.readSettings();
    expect(await jsonc(settingsFile)).toEqual({ launchFlags: '--mine', plugins: { 'claude-ui/set-aside': { options: { running: 'keep', news: 'wait', choices: ['in 2h', 'whenever'], time: '08:30' } } } });
    expect(await moves()).toContain('setAsideSettings');
    writeFileSync(settingsFile, '{ "setAsideTime": "07:00" }\n');
    await (await launch()).readSettings();
    expect(await jsonc(settingsFile)).toEqual({ setAsideTime: '07:00' });
  });

  it('keeps an option the plugin is given already over the one the move would write, and still takes the setting out', async () => {
    writeFileSync(settingsFile, '{ "setAsideNews": "wait", "setAsideTime": "08:30", "plugins": { "claude-ui/set-aside": { "enabled": false, "options": { "news": "show" } } } }\n');
    await (await launch()).readSettings();
    expect(await jsonc(settingsFile)).toEqual({ plugins: { 'claude-ui/set-aside': { enabled: false, options: { news: 'show', time: '08:30' } } } });
  });

  it('moves them from an older settings.local.json too, over the ones settings.json gives', async () => {
    writeFileSync(settingsFile, '{ "setAsideTime": "08:30" }\n');
    writeFileSync(localFile, '{ "setAsideTime": "07:00", "setAsideNews": "wait" }\n');
    await (await launch()).readSettings();
    expect(await jsonc(settingsFile)).toEqual({ plugins: { 'claude-ui/set-aside': { options: { news: 'wait', time: '07:00' } } } });
  });

  it("leaves the move for a later launch while settings.json's plugins is not an object", async () => {
    writeFileSync(settingsFile, '{ "setAsideTime": "08:30", "plugins": [] }\n');
    await (await launch()).readSettings();
    expect(await jsonc(settingsFile)).toEqual({ setAsideTime: '08:30', plugins: [] });
    expect(await moves()).not.toContain('setAsideSettings');
  });
});

describe("the move of leaveButton into the tabs plugin's options", () => {
  it('writes it as the option button, once, and takes the setting out of the file', async () => {
    writeFileSync(settingsFile, '{ "launchFlags": "--mine", "leaveButton": "finish" }\n');
    await (await launch()).readSettings();
    expect(await jsonc(settingsFile)).toEqual({ launchFlags: '--mine', plugins: { 'claude-ui/tabs': { options: { button: 'finish' } } } });
    expect(await moves()).toContain('tabsSettings');
  });

  it('leaves an option the plugin was given already, and still takes the setting out', async () => {
    writeFileSync(settingsFile, '{ "leaveButton": "finish", "plugins": { "claude-ui/tabs": { "options": { "button": "none" } } } }\n');
    await (await launch()).readSettings();
    expect(await jsonc(settingsFile)).toEqual({ plugins: { 'claude-ui/tabs': { options: { button: 'none' } } } });
  });
});

describe("the move of askBeforeFinishingParent into the parents plugin's options", () => {
  it('writes false as the option ask, once, and takes the setting out of the file', async () => {
    writeFileSync(settingsFile, '{ "launchFlags": "--mine", "askBeforeFinishingParent": false }\n');
    await (await launch()).readSettings();
    expect(await jsonc(settingsFile)).toEqual({ launchFlags: '--mine', plugins: { 'claude-ui/parents': { options: { ask: false } } } });
    expect(await moves()).toContain('parentsSettings');
  });

  it('writes no option for true, the option’s default, and still takes the setting out', async () => {
    writeFileSync(settingsFile, '{ "askBeforeFinishingParent": true }\n');
    await (await launch()).readSettings();
    expect(await jsonc(settingsFile)).toEqual({});
  });
});

describe("the move of the pieces of work's names to the parents plugin's", () => {
  const PARENT = 'claude-ui/parents/parent';
  const CHILD = 'claude-ui/parents/child';

  it('renames is:parent, is:child and the five items once, and a view’s nestUnderParents to nest where it gives no nest', async () => {
    writeFileSync(
      settingsFile,
      JSON.stringify({
        sessionActions: { places: [{ id: 'organise', items: ['make-parent', 'remove-parent', 'attach-to-parent', 'detach-from-parent', 'pin'] }, { id: 'open', items: ['fork', 'new-from-here'] }] },
        views: { mine: { query: 'is:parent -is:child parent', nestUnderParents: false }, both: { nest: true, nestUnderParents: false } },
      }),
    );
    writeFileSync(metaFile, JSON.stringify({ version: 3, ui: { query: 'is:child fix' } }));
    await (await fresh()).moveParentNames();
    expect(await jsonc(settingsFile)).toEqual({
      sessionActions: { places: [{ id: 'organise', items: ['claude-ui/parents/make', 'claude-ui/parents/remove', 'claude-ui/parents/attach', 'claude-ui/parents/detach', 'pin'] }, { id: 'open', items: ['fork', 'claude-ui/parents/new-from-here'] }] },
      views: { mine: { query: `is:${PARENT} -is:${CHILD} parent`, nest: false }, both: { nest: true } },
    });
    const meta = (await json(metaFile)) as { ui: { query: string }; moved: string[] };
    expect(meta.ui.query).toBe(`is:${CHILD} fix`);
    expect(meta.moved).toContain('parentNames');
  });
});

describe("the move of set aside's names to the set-aside plugin's", () => {
  const SET_ASIDE = 'claude-ui/set-aside/set-aside';
  const DUE = 'claude-ui/set-aside/due';
  const REMINDER = 'claude-ui/set-aside/reminder';

  it('renames is:set-aside, the due field and sort, the reminder type and the menu items once, never a free word, and a second launch changes nothing', async () => {
    writeFileSync(
      settingsFile,
      JSON.stringify({
        sessionActions: { places: [{ id: 'organise', items: ['set-aside', 'clear-set-aside', 'pin'] }], hidden: ['clear-set-aside'] },
        views: { mine: { query: 'is:set-aside due:<1d due', sort: 'due', sections: { a: { query: '-is:set-aside', hides: ['set-aside', 'worktree'], sort: 'due' }, b: { sort: 'recent' } } } },
        needsYou: { 'app.reminder': { enabled: false }, 'acme/x.y': { when: 'needs:app.reminder' } },
      }),
    );
    writeFileSync(metaFile, JSON.stringify({ version: 3, ui: { query: 'is:set-aside,running fix' }, needsYouSeen: { 'acme/x.y': { query: 'is:set-aside\ndue:<1d', pairs: {} } } }));
    await (await fresh()).moveSetAsideNames();
    expect(await jsonc(settingsFile)).toEqual({
      sessionActions: { places: [{ id: 'organise', items: [SET_ASIDE, 'claude-ui/set-aside/clear', 'pin'] }], hidden: ['claude-ui/set-aside/clear'] },
      views: { mine: { query: `is:${SET_ASIDE} ${DUE}:<1d due`, sort: DUE, sections: { a: { query: `-is:${SET_ASIDE}`, hides: [SET_ASIDE, 'worktree'], sort: DUE }, b: { sort: 'recent' } } } },
      needsYou: { [REMINDER]: { enabled: false }, 'acme/x.y': { when: `needs:${REMINDER}` } },
    });
    const meta = (await json(metaFile)) as { ui: { query: string }; needsYouSeen: unknown; moved: string[] };
    expect(meta.ui.query).toBe(`is:${SET_ASIDE},running fix`);
    expect(meta.needsYouSeen).toEqual({ 'acme/x.y': { query: `is:${SET_ASIDE}\n${DUE}:<1d`, pairs: {} } });
    expect(meta.moved).toContain('setAsideNames');
    writeFileSync(settingsFile, '{ "views": { "mine": { "query": "is:set-aside" } } }\n');
    await (await fresh()).moveSetAsideNames();
    expect(await jsonc(settingsFile)).toEqual({ views: { mine: { query: 'is:set-aside' } } });
  });

  it('leaves the move for a later launch while settings.json does not parse', async () => {
    writeFileSync(settingsFile, '{ "views": ');
    await (await fresh()).moveSetAsideNames();
    expect(await moves()).not.toContain('setAsideNames');
  });
});

describe('the move from settings.local.json', () => {
  const backup = path.join(dataDir, 'backups', 'config', 'settings.local.json.bak');

  it('writes what it holds into settings.json over the file’s own, keeping its comments, and takes it away, its text kept', async () => {
    writeFileSync(settingsFile, '{\n  // mine\n  "launchFlags": "--mine"\n}\n');
    writeFileSync(localFile, '{ "launchFlags": "--app", "undoRunning": "cold" }\n');
    const settings = await launch();
    const view = await settings.readSettings();
    expect([view.launchFlags.value, view.undoRunning.value]).toEqual(['--app', 'cold']);
    expect(await text(settingsFile)).toContain('// mine');
    await gone(localFile);
    expect(await text(backup)).toBe('{ "launchFlags": "--app", "undoRunning": "cold" }\n');
    expect(await moves()).toEqual(['launchFlags', 'settingsLocal', 'githubSettings', 'setAsideSettings', 'parentsSettings', 'tabsSettings', 'viewIds']);
  });

  it('leaves out a value it holds that cannot be used', async () => {
    writeFileSync(localFile, '{ "launchFlags": "--resume x", "undoRunning": "cold" }\n');
    const settings = await launch();
    await settings.readSettings();
    expect(await jsonc(settingsFile)).toEqual({ ...defaults, undoRunning: 'cold' });
  });

  it('waits for a launch where settings.json parses, and until then what it holds is not in force', async () => {
    writeFileSync(settingsFile, '{ "launchFlags": "--a"\n "x": 1 }\n');
    writeFileSync(localFile, '{ "undoRunning": "cold" }\n');
    let settings = await launch();
    expect((await settings.readSettings()).undoRunning.value).toBe('start');
    expect(await text(localFile)).toBe('{ "undoRunning": "cold" }\n');
    expect(await moves()).toEqual(['launchFlags']);
    expect(logged).toContain('warn settings settings.json does not parse, so what settings.local.json holds was not moved into it and is not used; the move is tried again at the next launch');

    writeFileSync(settingsFile, '{}\n');
    settings = await launch();
    expect((await settings.readSettings()).undoRunning.value).toBe('cold');
    await gone(localFile);
  });

  it('waits for a launch where settings.json names no setting it would write more than once', async () => {
    writeFileSync(settingsFile, '{ "undoRunning": "start", "undoRunning": "start" }\n');
    writeFileSync(localFile, '{ "undoRunning": "cold" }\n');
    let settings = await launch();
    expect((await settings.readSettings()).undoRunning.value).toBe('start');
    expect(await text(settingsFile)).toBe('{ "undoRunning": "start", "undoRunning": "start" }\n');
    expect(await text(localFile)).toBe('{ "undoRunning": "cold" }\n');
    expect(logged).toContain('warn settings settings.json names a setting the move would write more than once, so what settings.local.json holds was not moved into it and is not used; the move is tried again at the next launch');

    writeFileSync(settingsFile, '{ "undoRunning": "start" }\n');
    settings = await launch();
    expect((await settings.readSettings()).undoRunning.value).toBe('cold');
    await gone(localFile);
  });

  it('waits for a launch where it parses itself', async () => {
    writeFileSync(localFile, '{ "undoRunning": "cold"');
    let settings = await launch();
    expect((await settings.readSettings()).undoRunning.value).toBe('start');
    expect(await moves()).toEqual(['launchFlags', 'githubSettings', 'setAsideSettings', 'parentsSettings', 'tabsSettings', 'viewIds']);
    expect(logged).toContain('warn settings settings.local.json does not parse, so what it holds was not moved into settings.json and is not used; the move is tried again at the next launch');

    writeFileSync(localFile, '{ "undoRunning": "cold" }\n');
    settings = await launch();
    expect((await settings.readSettings()).undoRunning.value).toBe('cold');
    await gone(localFile);
  });

  it('is made once: a settings.local.json made after it is not read', async () => {
    let settings = await launch();
    await settings.readSettings();
    expect(await moves()).toEqual(['launchFlags', 'settingsLocal', 'githubSettings', 'setAsideSettings', 'parentsSettings', 'tabsSettings', 'viewIds']);
    writeFileSync(localFile, '{ "undoRunning": "cold" }\n');
    settings = await launch();
    expect((await settings.readSettings()).undoRunning.value).toBe('start');
  });
});

describe('telling the window', () => {
  it('pushes the settings when a person edits settings.json, and not after Settings’ own save', async () => {
    await resetModules();
    const config = await import('../../../../src/main/config/config');
    const settings = await import('../../../../src/main/config/settings');
    const sent: [string, unknown][] = [];
    const window = { isDestroyed: () => false, webContents: { send: (channel: string, payload: unknown) => sent.push([channel, payload]) } };
    const stop = config.registerConfig(() => window as never);
    settings.registerSettings(
      () => window as never,
      () => Promise.resolve(ticketsNeedsYou()),
      () => Promise.resolve(bundledViews()),
    );
    try {
      // macOS's watcher can hand a new watch the events of just before it, such as the creation of the folders `registerConfig` makes; those settle first.
      await new Promise((resolve) => setTimeout(resolve, 900));
      sent.length = 0;
      await settings.readSettings();
      await settings.saveSettings({ launchFlags: '--a' });
      await new Promise((resolve) => setTimeout(resolve, 900));
      expect(sent.filter(([channel]) => channel === 'settings:changed')).toEqual([]);
      writeFileSync(settingsFile, '{ "launchFlags": "--mine" }\n');
      await vi.waitFor(() => expect(sent.filter(([channel]) => channel === 'settings:changed')).toHaveLength(1), { timeout: 3000 });
    } finally {
      stop();
    }
  });

  it('pushes the views in force when a view file of yours is added to views/', async () => {
    await resetModules();
    const config = await import('../../../../src/main/config/config');
    const settings = await import('../../../../src/main/config/settings');
    const sent: [string, unknown][] = [];
    const window = { isDestroyed: () => false, webContents: { send: (channel: string, payload: unknown) => sent.push([channel, payload]) } };
    const stop = config.registerConfig(() => window as never);
    settings.registerSettings(
      () => window as never,
      () => Promise.resolve(ticketsNeedsYou()),
      () => Promise.resolve(bundledViews()),
    );
    try {
      await settings.readSettings();
      writeFileSync(path.join(configRoot, 'views', 'pinned.jsonc'), '{ "id": "pinned", "name": "Pinned", "query": "is:running", "groupBy": "none", "sort": "activity" }\n');
      await vi.waitFor(() => expect(sent.filter(([channel]) => channel === 'views:changed').map(([, views]) => (views as { id: string }[]).at(-1)?.id)).toEqual(['pinned']), { timeout: 3000 });
    } finally {
      stop();
    }
  });
});
