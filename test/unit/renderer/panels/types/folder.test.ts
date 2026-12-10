import { describe, it, expect } from 'vitest';
import type { TypeReport } from '../../../../../src/shared/panels';
import { commandType } from '../../../../../src/renderer/panels/types/command';
import { checkManifest, folderTypes } from '../../../../../src/renderer/panels/types/folder';

const report = (json: unknown, over: Partial<TypeReport> = {}): TypeReport => ({
  name: 'reviews',
  dir: '/cfg/panel-types/reviews',
  status: 'read',
  error: null,
  json,
  ...over,
});

const SOUND = { version: 1, kind: 'list', title: 'Reviews', icon: 'check', run: 'queue', interval: '5m', options: [{ name: 'for', kind: 'text' }] };
const AT = 'panel-types/reviews/panel.json: ';

describe('checkManifest', () => {
  it('reads a sound manifest, saying nothing about it', () => {
    expect(checkManifest(report(SOUND))).toEqual({
      name: 'reviews',
      dir: '/cfg/panel-types/reviews',
      folder: 'panel-types/reviews',
      plugin: null,
      manifest: { kind: 'list', title: 'Reviews', icon: 'check', run: 'queue', interval: '5m', options: [{ name: 'for', kind: 'text' }], bare: false },
      problems: [],
      notes: [],
    });
  });

  it('reads a type a plugin carries by its folder in the plugin, and names a script of it that is not JavaScript', () => {
    const carried = { ...report({ ...SOUND, run: 'list.mjs' }), name: 'acme/board/board', plugin: 'acme/board', folder: 'plugins/acme/board/ui/board' };
    expect(checkManifest(carried)).toMatchObject({ name: 'acme/board/board', folder: 'plugins/acme/board/ui/board', plugin: 'acme/board', problems: [] });
    expect(checkManifest({ ...carried, json: SOUND }).problems).toEqual(['plugins/acme/board/ui/board/panel.json: run queue is not a .js or .mjs file, which every script acme/board runs is, on the app’s own Node.']);
    expect(checkManifest({ ...carried, status: 'missing', json: null }).problems).toEqual(['plugins/acme/board/ui/board has no panel.json.']);
  });

  it('places the types the plugins in force carry by their full names, beside the folders of panel-types/', () => {
    const carried = { ...report({ ...SOUND, run: 'list.mjs' }), name: 'acme/board/board', plugin: 'acme/board', folder: 'plugins/acme/board' };
    expect(Object.keys(folderTypes([report(SOUND)], {}, [carried]).types)).toEqual(['reviews', 'acme/board/board']);
  });

  it('needs only a version, a kind and a script', () => {
    expect(checkManifest(report({ version: 1, kind: 'list', run: 'bin/list.sh' })).manifest).toEqual({
      kind: 'list',
      title: null,
      icon: null,
      run: 'bin/list.sh',
      interval: null,
      options: [],
      bare: false,
    });
  });

  it('reads a window type a plugin carries with no script, bare where it says so, taking the folder it looks in as its own option', () => {
    const carried = { ...report({ version: 1, kind: 'window', title: 'Notes', bare: true }), name: 'acme/notepad/notes', plugin: 'acme/notepad', folder: 'plugins/acme/notepad/notes' };
    expect(checkManifest(carried)).toMatchObject({ manifest: { kind: 'window', run: null, bare: true }, problems: [] });
    expect(folderTypes([], {}, [carried]).types['acme/notepad/notes']).toMatchObject({ bare: true, options: [{ name: 'cwd', kind: 'path', against: 'context', must: 'directory' }] });
  });

  it('refuses a window type outside a plugin, one given a script, and bare on another kind or as no true or false', () => {
    expect(checkManifest(report({ version: 1, kind: 'window' })).problems).toEqual([`${AT}kind window is for a panel type a plugin carries, which its window code draws; move this folder into a plugin.`]);
    const carried = { ...report({ version: 1, kind: 'window', run: 'notes.mjs' }), name: 'acme/notepad/notes', plugin: 'acme/notepad', folder: 'plugins/acme/notepad/notes' };
    expect(checkManifest(carried).problems).toEqual(['plugins/acme/notepad/notes/panel.json: run is for a list or command type; a window type is drawn by its plugin’s window code.']);
    expect(checkManifest(report({ ...SOUND, bare: true })).problems).toEqual([`${AT}bare is for a type of kind window, which draws its own header.`]);
    expect(checkManifest(report({ ...SOUND, bare: 'yes' })).problems).toEqual([`${AT}bare is not true or false.`]);
    const declares = (over: Record<string, unknown>) => checkManifest({ ...report({ version: 1, kind: 'window', ...over }), name: 'acme/notepad/notes', plugin: 'acme/notepad', folder: 'plugins/acme/notepad/notes' }).problems;
    expect(declares({ interval: '5m' })).toEqual(['plugins/acme/notepad/notes/panel.json: interval is for a list or command type, which runs a script.']);
    expect(declares({ options: [{ name: 'cwd', kind: 'text' }] })).toHaveLength(1);
  });

  it('says a folder has no manifest, or one that does not parse, or one that is not an object', () => {
    expect(checkManifest(report(null, { status: 'missing' })).problems).toEqual(['panel-types/reviews has no panel.json.']);
    expect(checkManifest(report(null, { status: 'unparsable', error: 'Unexpected end of JSON input' })).problems).toEqual([
      'panel-types/reviews/panel.json does not parse: Unexpected end of JSON input.',
    ]);
    expect(checkManifest(report([1])).problems).toEqual(['panel-types/reviews/panel.json is not a JSON object.']);
  });

  it.each([
    [{ version: undefined }, 'version is missing (this build reads 1).'],
    [{ version: 2 }, 'version 2 is not one this build reads (it reads 1).'],
    [{ kind: undefined }, 'kind is missing (this build has: list, command, window).'],
    [{ kind: 'html' }, 'kind "html" is not a kind this build has (it has: list, command, window).'],
    [{ title: 3 }, 'title is not a string.'],
    [{ title: ' ' }, 'title is empty.'],
    [{ run: undefined }, 'run is missing: the script this type runs, relative to its folder.'],
    [{ run: 7 }, 'run is not a string.'],
    [{ run: '' }, 'run is empty.'],
    [{ run: '/usr/bin/queue' }, 'run /usr/bin/queue is not inside the type’s folder; give a path relative to it.'],
    [{ run: '~/bin/queue' }, 'run ~/bin/queue is not inside the type’s folder; give a path relative to it.'],
    [{ run: 'bin/../../other/queue' }, 'run bin/../../other/queue is not inside the type’s folder; give a path relative to it.'],
    [{ interval: 'often' }, 'interval "often" is not a duration like 30s, 5m or 1h.'],
    [{ interval: '1s' }, 'interval 1s is shorter than the 10s it can be at the least.'],
    [{ interval: '48h' }, 'interval 48h is longer than the 24h it can be at the most.'],
    [{ options: {} }, 'options is not an array.'],
    [{ options: ['for'] }, 'options[0] is not an object.'],
    [{ options: [{ kind: 'text' }] }, 'options[0] has no name.'],
    [{ options: [{ name: 'For', kind: 'text' }] }, 'option "For" is not lowercase letters, digits and underscores, starting with a letter.'],
    [{ options: [{ name: 'cwd', kind: 'text' }] }, 'option cwd is the list kind’s own; call it something else.'],
    [{ options: [{ name: 'interval', kind: 'text' }] }, 'option interval is the list kind’s own; call it something else.'],
    [{ options: [{ name: 'watch', kind: 'text' }] }, 'option watch is the list kind’s own; call it something else.'],
    [{ options: [{ name: 'for', kind: 'text' }, { name: 'for', kind: 'text' }] }, 'option for is declared twice.'],
    [{ options: [{ name: 'for' }] }, 'option for has no kind (it can be: text, list, on-off, number, choice).'],
    [{ options: [{ name: 'repo', kind: 'path' }] }, 'option repo: kind "path" is not one a manifest can declare in this build (it can: text, list, on-off, number, choice).'],
    [{ options: [{ name: 'for', kind: 'text', fields: [{ name: 'a', kind: 'text' }] }] }, 'option for: fields are for a list; a text has none.'],
    [{ options: [{ name: 'actions', kind: 'list', fields: {} }] }, 'option actions: fields is not an array.'],
    [{ options: [{ name: 'actions', kind: 'list', fields: [] }] }, 'option actions: fields is empty; leave it out for a list of texts.'],
    [{ options: [{ name: 'actions', kind: 'list', fields: ['button'] }] }, 'option actions: fields[0] is not an object.'],
    [{ options: [{ name: 'actions', kind: 'list', fields: [{ kind: 'text' }] }] }, 'option actions: fields[0] has no name.'],
    [{ options: [{ name: 'actions', kind: 'list', fields: [{ name: 'Button', kind: 'text' }] }] }, 'option actions: field "Button" is not lowercase letters, digits and underscores, starting with a letter.'],
    [{ options: [{ name: 'actions', kind: 'list', fields: [{ name: 'button', kind: 'text' }, { name: 'button', kind: 'text' }] }] }, 'option actions: field button is declared twice.'],
    [{ options: [{ name: 'actions', kind: 'list', fields: [{ name: 'button' }] }] }, 'option actions: field button has no kind (it can be: text, number).'],
    [{ options: [{ name: 'actions', kind: 'list', fields: [{ name: 'tags', kind: 'list' }] }] }, 'option actions: field tags: kind "list" is not one a field can be in this build (it can: text, number).'],
  ])('refuses %j: %s', (over, problem) => {
    const checked = checkManifest(report({ ...SOUND, ...over }));
    expect(checked.problems).toEqual([AT + problem]);
    expect(checked.manifest).toBeNull();
  });

  it('reads a list, of objects with the fields it declares or of texts without them', () => {
    const actions = { name: 'actions', kind: 'list', fields: [{ name: 'button', kind: 'text' }, { name: 'prompt', kind: 'text' }] };
    const labels = { name: 'labels', kind: 'list' };
    const checked = checkManifest(report({ ...SOUND, options: [actions, labels] }));
    expect(checked.problems).toEqual([]);
    expect(checked.manifest?.options).toEqual([actions, labels]);
  });

  it("notes a field's key it does not read, as it does an option's", () => {
    const checked = checkManifest(report({ ...SOUND, options: [{ name: 'actions', kind: 'list', fields: [{ name: 'button', kind: 'text', hint: 'Start' }] }] }));
    expect(checked.problems).toEqual([]);
    expect(checked.notes).toEqual([`${AT}option actions: field button: hint is not a field this build reads; it is ignored.`]);
  });

  it('collects every problem, not only the first', () => {
    expect(checkManifest(report({ kind: 'html', run: '/x' })).problems).toEqual([
      `${AT}version is missing (this build reads 1).`,
      `${AT}kind "html" is not a kind this build has (it has: list, command, window).`,
      `${AT}run /x is not inside the type’s folder; give a path relative to it.`,
    ]);
  });

  it('notes what it does not stop on: an icon it does not have, and fields it does not read', () => {
    const checked = checkManifest(report({ ...SOUND, icon: 'rocket', colour: 'red', options: [{ name: 'for', kind: 'text', hint: 'me' }] }));
    expect(checked.problems).toEqual([]);
    expect(checked.manifest?.icon).toBeNull();
    expect(checked.notes).toEqual([
      expect.stringMatching(/^panel-types\/reviews\/panel\.json: icon "rocket" is not an icon this build has \(it has: .+\); the list icon is used\.$/),
      `${AT}option for: hint is not a field this build reads; it is ignored.`,
      `${AT}colour is not a field this build reads; it is ignored.`,
    ]);
  });
});

describe('folderTypes', () => {
  const builtins = { command: commandType };

  it('adds a type per folder beside the built-ins, named after the folder', () => {
    const { types, notes } = folderTypes([report(SOUND)], builtins);
    expect(Object.keys(types)).toEqual(['command', 'reviews']);
    expect(notes).toEqual(['panel-types/ still works but is going: move reviews each into a plugin, list it in that plugin’s panels, and name it <vendor>/<plugin>/reviews in the layout.']);
    const reviews = types.reviews;
    expect(reviews).toMatchObject({ name: 'reviews', icon: 'check', exactlyOne: [] });
    expect(reviews.defaultTitle({})).toBe('Reviews');
    // The list kind's own options first, then the manifest's.
    expect(reviews.options.map((option) => option.name)).toEqual(['cwd', 'interval', 'watch', 'for']);
  });

  it('gives a type of kind command the command kind’s own options, git alone to watch, and the command icon where its manifest names none', () => {
    const { types } = folderTypes([report({ version: 1, kind: 'command', run: 'checks.sh', options: [{ name: 'depth', kind: 'number' }] })], builtins);
    const checks = types.reviews;
    expect(checks.icon).toBe('command');
    expect(checks.options.map((option) => option.name)).toEqual(['cwd', 'interval', 'watch', 'depth']);
    expect(checks.options.find((option) => option.name === 'watch')?.values).toEqual(['git']);
  });

  it('names the kind’s own icon in the note on an icon it does not have', () => {
    expect(checkManifest(report({ version: 1, kind: 'command', run: 'checks.sh', icon: 'rocket' })).notes).toEqual([expect.stringMatching(/; the command icon is used\.$/)]);
  });

  it('says once that panel-types/ is going, naming every type read from it, and nothing of a folder not read or of a plugin’s type', () => {
    const carried = { ...report({ ...SOUND, run: 'list.mjs' }), name: 'acme/board/board', plugin: 'acme/board', folder: 'plugins/acme/board' };
    const { notes } = folderTypes([report(SOUND), report(SOUND, { name: 'todo' }), report(SOUND, { name: 'command' })], builtins, [carried]);
    expect(notes).toEqual([
      'panel-types/command is not read: command is a type the app has built in.',
      'panel-types/ still works but is going: move reviews and todo each into a plugin, list it in that plugin’s panels, and name it <vendor>/<plugin>/<name> in the layout.',
    ]);
    expect(folderTypes([], builtins, [carried]).notes).toEqual([]);
  });

  it('keeps a type whose manifest is wrong, so its entries say why where they stand', () => {
    const { types } = folderTypes([report({ version: 1, kind: 'list' })], builtins);
    expect(types.reviews).toMatchObject({ name: 'reviews', icon: 'list', options: [] });
    expect(types.reviews.defaultTitle({})).toBeNull();
  });

  it('does not read a folder named like a built-in, or one whose name cannot be a type’s, and says so', () => {
    const { types, notes } = folderTypes([report(SOUND, { name: 'command' }), report(SOUND, { name: 'My Reviews' })], builtins);
    expect(types.command).toBe(commandType);
    expect(Object.keys(types)).toEqual(['command']);
    expect(notes).toEqual([
      'panel-types/command is not read: command is a type the app has built in.',
      'panel-types/My Reviews is not read: a type is named after its folder, and the name has to be lowercase letters, digits, hyphens and underscores, starting with a letter or digit.',
    ]);
  });

  it('gives a type a revision that follows its manifest, so an edit mounts its panels afresh', () => {
    const before = folderTypes([report(SOUND)], builtins).types.reviews.revision;
    expect(folderTypes([report(SOUND)], builtins).types.reviews.revision).toBe(before);
    expect(folderTypes([report({ ...SOUND, interval: '10m' })], builtins).types.reviews.revision).not.toBe(before);
    expect(commandType.revision).toBeUndefined();
  });
});
