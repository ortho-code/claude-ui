import { describe, it, expect } from 'vitest';
import { checkPluginManifest } from '../../../../src/shared/plugins/manifest';
import { WINDOW_API, WINDOW_API_MINOR } from '../../../../src/shared/plugins/contract';

const AT = 'plugins/acme/pages/plugin.json: ';
/** The window API this build has, and the minor after it, which it does not. */
const BUILD = `${WINDOW_API}.${WINDOW_API_MINOR}`;
const NEWER = `${WINDOW_API}.${WINDOW_API_MINOR + 1}`;

const KIND = { id: 'page', icon: 'file', one: 'page', many: 'pages', how: 'published here', menu: 'Pages' };
const sound = (links: Record<string, unknown> = {}, rest: Record<string, unknown> = {}): Record<string, unknown> => ({
  format: 1,
  version: '1.4.0',
  title: 'Pages',
  links: { kinds: [KIND], records: [{ tool: 'Artifact', results: true }], run: 'links.js', ...links },
  ...rest,
});
const check = (json: unknown): ReturnType<typeof checkPluginManifest> => checkPluginManifest('acme/pages', '/plugins/acme/pages', json);
const problems = (json: unknown): string[] => check(json).problems;

describe('checkPluginManifest', () => {
  it('reads a sound manifest, each left-out field at its default', () => {
    expect(check(sound())).toEqual({
      name: 'acme/pages',
      dir: '/plugins/acme/pages',
      manifest: {
        name: 'acme/pages',
        version: '1.4.0',
        title: 'Pages',
        description: null,
        author: null,
        requires: [],
        recommends: [],
        links: {
          kinds: [{ ...KIND, id: 'acme/pages/page', has: null, pill: null, inTooltip: false, settles: null, words: false, roles: [], fields: [], standing: [], waitsOn: {}, page: { scripts: [], styles: [], fonts: [] } }],
          adds: [],
          records: [{ tool: 'Artifact', results: true }],
          run: 'links.js',
          interval: null,
          focus: null,
        },
        needsYou: [],
        panels: [],
        views: [],
        options: [],
        window: null,
        opens: null,
        main: null,
        tokens: {},
        sessionFields: [], sorts: [], marks: [], holds: null, groupings: [], nestings: [],
      },
      problems: [],
      notes: [],
    });
  });

  it('reads the needs-you type files it lists as paths inside its folder, and names one climbing out of it, one given twice, or one that is no path', () => {
    expect(check(sound({}, { needsYou: ['needs-you/page.gone.jsonc', 'types/page.moved.jsonc'] })).manifest?.needsYou).toEqual(['needs-you/page.gone.jsonc', 'types/page.moved.jsonc']);
    expect(problems(sound({}, { needsYou: ['../other/page.gone.jsonc', '/etc/page.jsonc'] }))).toEqual([
      `${AT}needsYou[0] ../other/page.gone.jsonc is not inside the plugin's folder; give a path relative to it.`,
      `${AT}needsYou[1] /etc/page.jsonc is not inside the plugin's folder; give a path relative to it.`,
    ]);
    expect(problems(sound({}, { needsYou: ['a.jsonc', 'a.jsonc'] }))).toEqual([`${AT}needsYou names a.jsonc twice.`]);
    expect(problems(sound({}, { needsYou: 'a.jsonc' }))).toEqual([`${AT}needsYou is not an array.`]);
  });

  it('reads a plugin that carries only panels, or only views, as one with no links, and names one that adds none of them', () => {
    expect(check({ format: 1, version: '1.4.0', title: 'Board', panels: ['.'] }).manifest).toEqual({ name: 'acme/pages', version: '1.4.0', title: 'Board', description: null, author: null, requires: [], recommends: [], links: null, needsYou: [], panels: ['.'], views: [], options: [], window: null, opens: null, main: null, tokens: {}, sessionFields: [], sorts: [], marks: [], holds: null, groupings: [], nestings: [] });
    expect(check({ format: 1, version: '1.4.0', title: 'Lists', views: ['pinned.jsonc'] }).manifest).toEqual({ name: 'acme/pages', version: '1.4.0', title: 'Lists', description: null, author: null, requires: [], recommends: [], links: null, needsYou: [], panels: [], views: ['pinned.jsonc'], options: [], window: null, opens: null, main: null, tokens: {}, sessionFields: [], sorts: [], marks: [], holds: null, groupings: [], nestings: [] });
    expect(problems({ format: 1, version: '1.4.0', title: 'Later' })).toEqual([`${AT}it adds nothing: give links, panels, views or window.`]);
  });

  it('reads the view files it lists as paths inside its folder, and names one climbing out of it or one given twice', () => {
    expect(check(sound({}, { views: ['views/pinned.jsonc', 'recent.jsonc'] })).manifest?.views).toEqual(['views/pinned.jsonc', 'recent.jsonc']);
    expect(problems(sound({}, { views: ['../other/pinned.jsonc'] }))).toEqual([`${AT}views[0] ../other/pinned.jsonc is not inside the plugin's folder; give a path relative to it.`]);
    expect(problems(sound({}, { views: ['a.jsonc', 'a.jsonc'] }))).toEqual([`${AT}views names a.jsonc twice.`]);
  });

  it('reads the panel folders it lists as paths inside its folder, and names one climbing out, two the layout would name alike, and a folder name no type can have', () => {
    expect(check(sound({}, { panels: ['board', 'ui/archive/', '.'] })).manifest?.panels).toEqual(['board', 'ui/archive/', '.']);
    expect(problems(sound({}, { panels: ['../board'] }))).toEqual([`${AT}panels[0] ../board is not inside the plugin's folder; give a path relative to it.`]);
    expect(problems(sound({}, { panels: ['a/board', 'b/board'] }))).toEqual([`${AT}panels a/board and b/board are both named board in the layout; rename one of the folders.`]);
    expect(problems(sound({}, { panels: ['pages', '.'] }))).toEqual([`${AT}panels pages and . are both named pages in the layout; rename one of the folders.`]);
    expect(problems(sound({}, { panels: ['My Board'] }))).toEqual([`${AT}panels My Board names a folder the layout cannot name a type by: My Board is not lowercase letters, digits, dashes and underscores.`]);
  });

  it('refuses a folder whose name could not be a plugin’s', () => {
    const refused = (name: string) => checkPluginManifest(name, '/x', sound()).problems;
    expect(refused('acme/Pages!')).toEqual(['plugins/acme/Pages! is not read: a plugin is named after its two folders, plugins/<vendor>/<name>/, and each has to be lowercase letters, digits, dashes and underscores.']);
    expect(refused('pages')).toHaveLength(1);
    expect(refused('acme/pages/more')).toHaveLength(1);
  });

  it('refuses what is not a JSON object', () => {
    expect(problems([])).toEqual([`${AT}it is not a JSON object.`]);
  });

  it('names a format missing or one this build does not read', () => {
    expect(problems(sound({}, { format: undefined }))).toEqual([`${AT}format is missing (this build reads 1).`]);
    expect(problems(sound({}, { format: 2 }))).toEqual([`${AT}format 2 is not one this build reads (it reads 1).`]);
  });

  it('says both changes to a manifest whose version is still the format’s', () => {
    expect(problems(sound({}, { format: undefined, version: 1 }))).toEqual([`${AT}version 1 is what format says now: write "format": 1, and give version the plugin's own, such as "1.0.0".`]);
  });

  it('reads the plugin’s own version, three numbers and what may follow them, and names one missing or in another form', () => {
    for (const version of ['0.1.0', '12.0.3', '1.0.0-beta.2', '1.0.0+build.5']) expect(check(sound({}, { version })).manifest?.version).toBe(version);
    expect(problems(sound({}, { version: undefined }))).toEqual([`${AT}version is missing.`]);
    expect(problems(sound({}, { version: 1 }))).toEqual([`${AT}version is not a string.`]);
    for (const version of ['1.4', 'v1.4.0', '1.4.0 beta']) expect(problems(sound({}, { version }))).toEqual([`${AT}version ${JSON.stringify(version)} is not three numbers with dots between them, such as "1.0.0".`]);
  });

  it('reads what the plugin says of itself and who made it, and names one that is empty or no text', () => {
    expect(check(sound({}, { description: 'The pages of a session.', author: 'Acme' })).manifest).toMatchObject({ description: 'The pages of a session.', author: 'Acme' });
    expect(problems(sound({}, { description: ' ', author: { name: 'Acme' } }))).toEqual([`${AT}description is empty.`, `${AT}author is not a string.`]);
  });

  it('names a title missing, of another type, or blank', () => {
    expect(problems(sound({}, { title: undefined }))).toEqual([`${AT}title is missing.`]);
    expect(problems(sound({}, { title: 3 }))).toEqual([`${AT}title is not a string.`]);
    expect(problems(sound({}, { title: ' ' }))).toEqual([`${AT}title is empty.`]);
  });

  it('names links that are not an object, and links with neither kinds of their own nor kinds they add to', () => {
    const neither = `${AT}links has neither kinds nor adds: a plugin with links declares a kind, or adds to one a plugin it requires declares.`;
    expect(problems(sound({}, { links: [] }))).toEqual([`${AT}links is not an object.`]);
    expect(problems(sound({ kinds: undefined }))).toEqual([neither]);
    expect(problems(sound({ kinds: [] }))).toEqual([neither]);
  });

  it('names a kind id that could not be a query value, and one this plugin has already, and takes one of the row’s marks', () => {
    expect(problems(sound({ kinds: [{ ...KIND, id: 'Page' }] }))).toEqual([`${AT}links.kinds[0].id Page is not lowercase letters, digits, dashes and underscores, starting with a letter or digit.`]);
    expect(problems(sound({ kinds: [KIND, KIND] }))).toEqual([`${AT}links.kinds[1].id page is a kind of this plugin's already; call it something else.`]);
    expect(check(sound({ kinds: [{ ...KIND, id: 'pin' }] })).manifest?.links?.kinds[0]?.id).toBe('acme/pages/pin');
  });

  it('names each word a kind is drawn by that is missing', () => {
    expect(problems(sound({ kinds: [{ ...KIND, one: undefined, menu: undefined }] }))).toEqual([`${AT}links.kinds[0].one is missing.`, `${AT}links.kinds[0].menu is missing.`]);
  });

  it('draws a kind whose icon this build lacks with the list icon, and says so without refusing it', () => {
    const checked = check(sound({ kinds: [{ ...KIND, icon: 'rocket' }] }));
    expect(checked.manifest?.links?.kinds[0]?.icon).toBe('list');
    expect(checked.notes).toEqual([expect.stringMatching(/^plugins\/acme\/pages\/plugin\.json: links\.kinds\[0\]\.icon "rocket" is not an icon this build has \(it has: .*\); the list icon is used\.$/)]);
  });

  it('reads a pill as words and a tooltip, and names one without both', () => {
    expect(check(sound({ kinds: [{ ...KIND, has: 'has a page', pill: { words: 'Page', tooltip: 'Only pages' } }] })).manifest?.links?.kinds[0]?.pill).toEqual({ words: 'Page', tooltip: 'Only pages' });
    expect(problems(sound({ kinds: [{ ...KIND, has: 'has a page', pill: { words: 'Page' } }] }))).toEqual([`${AT}links.kinds[0].pill.tooltip is missing.`]);
  });

  it('names a pill on a kind without has, since the pill writes has: for it', () => {
    expect(problems(sound({ kinds: [{ ...KIND, pill: { words: 'Page', tooltip: 'Only pages' } }] }))).toEqual([`${AT}links.kinds[0].pill needs has, since the pill writes has:acme/pages/page.`]);
  });

  it('names an inTooltip that is not true or false', () => {
    expect(problems(sound({ kinds: [{ ...KIND, inTooltip: 'yes' }] }))).toEqual([`${AT}links.kinds[0].inTooltip is not true or false.`]);
  });

  it('reads a filter of a record type and one of a tool, and names one that is neither, both, or a record asking for results', () => {
    expect(check(sound({ records: [{ record: 'pr-link' }, { tool: 'Bash', contains: 'gh ' }] })).manifest?.links?.records).toEqual([{ record: 'pr-link' }, { tool: 'Bash', contains: 'gh ' }]);
    expect(problems(sound({ records: [{}] }))).toEqual([`${AT}links.records[0] names neither or both of record and tool; give one.`]);
    expect(problems(sound({ records: [{ record: 'x', tool: 'y' }] }))).toEqual([`${AT}links.records[0] names neither or both of record and tool; give one.`]);
    expect(problems(sound({ records: [{ record: 'x', results: true }] }))).toEqual([`${AT}links.records[0]: results is for a tool.`]);
    expect(problems(sound({ records: [{ tool: 'Bash', results: 'yes' }] }))).toEqual([`${AT}links.records[0].results is not true or false.`]);
  });

  it('reads a filter of a record type holding a text', () => {
    expect(check(sound({ records: [{ record: 'user', contains: '<command-args>' }] })).manifest?.links?.records).toEqual([{ record: 'user', contains: '<command-args>' }]);
  });

  it('reads a plugin with no records, which reads no transcript', () => {
    expect(check(sound({ records: undefined })).manifest?.links?.records).toEqual([]);
  });

  it('names a script missing where records or an interval need one, and one outside the plugin’s folder', () => {
    expect(problems(sound({ run: undefined }))).toEqual([`${AT}links.records is for a script, and links.run is missing.`]);
    expect(problems(sound({ run: undefined, records: undefined, interval: '5m' }))).toEqual([`${AT}links.interval is for a script, and links.run is missing.`]);
    expect(problems(sound({ run: '../other/links.js' }))).toEqual([`${AT}links.run ../other/links.js is not inside the plugin's folder; give a path relative to it.`]);
    expect(problems(sound({ run: '/usr/bin/links' }))).toEqual([`${AT}links.run /usr/bin/links is not inside the plugin's folder; give a path relative to it.`]);
  });

  it('reads a .js or .mjs script, and names any other, since every script a plugin runs is JavaScript on the app’s own Node', () => {
    expect(check(sound({ run: 'links.mjs' })).manifest?.links?.run).toBe('links.mjs');
    expect(problems(sound({ run: 'links.sh' }))).toEqual([`${AT}links.run links.sh is not a .js or .mjs file, which every script a plugin runs is, on the app's own Node; start one in another language from such a file.`]);
  });

  it('reads an interval of a minute to a day, in ms, and names one outside that or not a duration', () => {
    expect(check(sound({ interval: '5m' })).manifest?.links?.interval).toBe(300_000);
    expect(problems(sound({ interval: '30s' }))).toEqual([`${AT}links.interval 30s is shorter than the 1m it can be at the least.`]);
    expect(problems(sound({ interval: '25h' }))).toEqual([`${AT}links.interval 25h is longer than the 24h it can be at the most.`]);
    expect(problems(sound({ interval: 5 }))).toEqual([`${AT}links.interval 5 is not a duration like 5m or 1h.`]);
  });

  it('reads a focus by the same bounds as an interval, and names one without a script', () => {
    expect(check(sound({ focus: '1m' })).manifest?.links?.focus).toBe(60_000);
    expect(problems(sound({ focus: '10s' }))).toEqual([`${AT}links.focus 10s is shorter than the 1m it can be at the least.`]);
    expect(problems(sound({ run: undefined, records: undefined, focus: '1m' }))).toEqual([`${AT}links.focus is for a script, and links.run is missing.`]);
  });

  it('notes a field this build does not read, at every level, and still reads the plugin', () => {
    const checked = check(sound({ later: 1, kinds: [{ ...KIND, colour: 'red' }], records: [{ tool: 'Bash', when: 'now' }] }, { actions: [] }));
    expect(checked.manifest).not.toBeNull();
    expect(checked.notes).toEqual([
      `${AT}links.kinds[0]: colour is not a field this build reads; it is ignored.`,
      `${AT}links.records[0]: when is not a field this build reads; it is ignored.`,
      `${AT}links: later is not a field this build reads; it is ignored.`,
      `${AT}actions is not a field this build reads; it is ignored.`,
    ]);
  });

  it('reads no manifest from a plugin with any problem, so it adds nothing', () => {
    expect(check(sound({ run: undefined })).manifest).toBeNull();
  });

  it('reads a kind’s roles, its fields with their values, and its free words, a value taking tokens only where it says so', () => {
    const roles = [{ value: 'own', words: 'a page you wrote' }];
    const fields = [{ name: 'state', words: 'is in that state', values: [{ value: 'draft', words: 'a draft' }, { value: 'asked', words: 'asked again', tokens: true }] }];
    expect(check(sound({ kinds: [{ ...KIND, words: true, roles, fields }] })).manifest?.links?.kinds[0]).toMatchObject({
      words: true,
      roles,
      fields: [{ name: 'state', words: 'is in that state', values: [{ value: 'draft', words: 'a draft', tokens: false }, { value: 'asked', words: 'asked again', tokens: true }] }],
    });
  });

  it('reads a plugin that only declares kinds, with no script, whose links other plugins print', () => {
    expect(check(sound({ run: undefined, records: undefined })).manifest?.links).toMatchObject({ kinds: [{ id: 'acme/pages/page' }], adds: [], records: [], run: null, interval: null, focus: null });
  });

  it('reads the plugins a plugin requires and the kinds of theirs it adds links to', () => {
    expect(check(sound({ kinds: undefined, adds: ['acme/tracker/story'] }, { requires: ['acme/tracker'] })).manifest).toMatchObject({ requires: ['acme/tracker'], links: { kinds: [], adds: ['acme/tracker/story'], run: 'links.js' } });
  });

  it('names adds without requires, adds without a script, a requirement named twice, and a plugin requiring itself', () => {
    expect(problems(sound({ kinds: undefined, adds: ['acme/tracker/story'] }))).toEqual([`${AT}links.adds names kinds of other plugins, so requires has to name the plugins they are of.`]);
    expect(problems(sound({ kinds: undefined, adds: ['acme/tracker/story'], run: undefined, records: undefined }, { requires: ['acme/tracker'] }))).toEqual([`${AT}links.run is missing: a plugin that adds links to other kinds prints them with its script.`]);
    expect(problems(sound({}, { requires: ['acme/base', 'acme/base'] }))).toEqual([`${AT}requires names acme/base twice.`]);
    expect(problems(sound({}, { requires: ['acme/pages'] }))).toEqual([`${AT}requires names acme/pages, the plugin itself.`]);
    expect(problems(sound({}, { requires: ['base'] }))).toEqual([`${AT}requires[0] base is not a plugin's name, its vendor and its own joined by a slash, such as acme/tracker.`]);
  });

  it('reads recommends as plugin names, and names one that is the plugin itself, one requires names already, or one without window code', () => {
    const windowed = { window: { entry: 'window.js', api: 1 } };
    expect(check(sound({}, { ...windowed, recommends: ['acme/notes'] })).manifest?.recommends).toEqual(['acme/notes']);
    expect(problems(sound({}, { ...windowed, recommends: ['acme/pages'] }))).toEqual([`${AT}recommends names acme/pages, the plugin itself.`]);
    expect(problems(sound({}, { ...windowed, requires: ['acme/notes'], recommends: ['acme/notes'] }))).toEqual([`${AT}recommends names acme/notes, which requires names already.`]);
    expect(problems(sound({}, { recommends: ['acme/notes'] }))).toEqual([`${AT}recommends needs window: only window code reads what a plugin it recommends offers.`]);
    expect(problems(sound({}, { ...windowed, recommends: ['notes'] }))).toEqual([`${AT}recommends[0] notes is not a plugin's name, its vendor and its own joined by a slash, such as acme/tracker.`]);
  });

  it('names a kind in adds written bare, with the full name it takes, and one of a plugin requires does not name', () => {
    expect(problems(sound({ kinds: undefined, adds: ['story'] }, { requires: ['acme/tracker'] }))).toEqual([`${AT}links.adds[0] story is not a kind's full name, <vendor>/<name>/<id>, such as acme/tracker/story.`]);
    expect(problems(sound({ kinds: undefined, adds: ['acme/other/story'] }, { requires: ['acme/tracker'] }))).toEqual([`${AT}links.adds acme/other/story is a kind of acme/other, which requires does not name.`]);
  });

  describe('a kind’s standing', () => {
    const roles = [{ value: 'own', words: 'yours' }];
    const fields = [{ name: 'state', words: 'its state', values: [{ value: 'open', words: 'open' }, { value: 'done', words: 'done' }] }];
    const standing = (rules: unknown[], more: Record<string, unknown> = {}) => sound({ kinds: [{ ...KIND, roles, fields, standing: rules, ...more }] });
    const RULE = { when: 'acme/pages/page.state:open -acme/pages/page.state:done', words: 'open', counted: 'open', tone: 'normal' };

    it('reads its rules, each with no type and nothing counted where it says none, and who a link waits on by role', () => {
      expect(check(standing([RULE, { when: 'acme/pages/page.state:done', words: 'done', tone: 'muted', type: 'acme/pages/page.done' }], { waitsOn: { own: 'the reviewers' } })).manifest?.links?.kinds[0]).toMatchObject({
        standing: [
          { ...RULE, type: null },
          { when: 'acme/pages/page.state:done', words: 'done', counted: null, tone: 'muted', type: 'acme/pages/page.done' },
        ],
        waitsOn: { own: 'the reviewers' },
      });
    });

    it('names a rule reading another field than its kind’s own, words without a field, a value its field does not take, and a tone there is not', () => {
      expect(problems(standing([{ ...RULE, when: 'is:pinned' }]))).toEqual([`${AT}links.kinds[0].standing[0].when: There is no field is:.`]);
      expect(problems(standing([{ ...RULE, when: 'open' }]))).toEqual([`${AT}links.kinds[0].standing[0].when names words without a field; a rule reads only acme/pages/page's own fields.`]);
      expect(problems(standing([{ ...RULE, when: 'acme/pages/page.state:gone' }]))).toEqual([`${AT}links.kinds[0].standing[0].when: gone is not a value of acme/pages/page.state:.`]);
      expect(problems(standing([{ ...RULE, when: 'page.state:open' }]))).toEqual([`${AT}links.kinds[0].standing[0].when: There is no field page.state:; it is acme/pages/page.state: now.`]);
      expect(problems(standing([{ ...RULE, type: 'page.done' }]))).toEqual([`${AT}links.kinds[0].standing[0].type page.done is not a needs-you type's full name, <vendor>/<name>/<id>, such as acme/pages/page.done.`]);
      expect(problems(standing([{ ...RULE, tone: 'red' }]))).toEqual([`${AT}links.kinds[0].standing[0].tone "red" is not one of danger, attention, positive, again, normal, muted.`]);
    });

    it('names who a link waits on for a role the kind does not declare', () => {
      expect(problems(standing([RULE], { waitsOn: { other: 'the author' } }))).toEqual([`${AT}links.kinds[0].waitsOn.other is not a role of the kind.`]);
    });
  });

  it('names a role, a field or a value a query could not write, or could not tell from another', () => {
    const field = (values: unknown, name = 'state') => ({ name, words: 'w', values });
    expect(problems(sound({ kinds: [{ ...KIND, roles: [{ value: 'Own', words: 'w' }] }] }))).toEqual([`${AT}links.kinds[0].roles[0].value Own is not lowercase letters, digits, dashes and underscores, starting with a letter or digit.`]);
    expect(problems(sound({ kinds: [{ ...KIND, roles: [{ value: 'own', words: 'w' }, { value: 'own', words: 'x' }] }] }))).toEqual([`${AT}links.kinds[0].roles names own twice.`]);
    expect(problems(sound({ kinds: [{ ...KIND, fields: [field([{ value: 'a', words: 'w' }]), field([{ value: 'b', words: 'w' }])] }] }))).toEqual([`${AT}links.kinds[0].fields names state twice.`]);
    expect(problems(sound({ kinds: [{ ...KIND, fields: [field([])] }] }))).toEqual([`${AT}links.kinds[0].fields[0].values is empty: a field takes at least one value.`]);
    expect(problems(sound({ kinds: [{ ...KIND, fields: [field([{ value: 'a', words: 'w', tokens: 'yes' }])] }] }))).toEqual([`${AT}links.kinds[0].fields[0].values[0].tokens is not true or false.`]);
    expect(problems(sound({ kinds: [{ ...KIND, words: 'yes' }] }))).toEqual([`${AT}links.kinds[0].words is not true or false.`]);
  });
});

describe('a plugin’s window code', () => {
  const WINDOW = { entry: 'window.js', styles: ['window.css'], api: 1 };
  const withWindow = (rest: Record<string, unknown>): Record<string, unknown> => ({ format: 1, version: '1.4.0', title: 'Notepad', ...rest });

  it('reads its module, its stylesheets and the API it is written against, with what it opens, and adds something with nothing else', () => {
    const { manifest, problems: said } = check(withWindow({ window: WINDOW, opens: { file: ['*.txt'] } }));
    expect(said).toEqual([]);
    expect(manifest).toMatchObject({ window: { entry: 'window.js', styles: ['window.css'], api: 1 }, opens: { file: ['*.txt'], page: false } });
  });

  it('refuses a module that is not JavaScript, a stylesheet that is not CSS, a file outside its folder, and an API this build does not have', () => {
    expect(problems(withWindow({ window: { entry: 'window.ts', styles: ['look.scss'], api: 1 } }))).toEqual([
      `${AT}window.entry window.ts is not a .js or .mjs file.`,
      `${AT}window.styles[0] look.scss is not a .css file.`,
    ]);
    expect(problems(withWindow({ window: { entry: '../other/window.js', api: 1 } }))).toEqual([`${AT}window.entry ../other/window.js is not inside the plugin's folder; give a path relative to it.`]);
    expect(problems(withWindow({ window: { entry: 'window.js', api: 0 } }))).toEqual([`${AT}window.api 0 is not a window API this build has (it has ${BUILD}).`]);
    expect(problems(withWindow({ window: { entry: 'window.js' } }))).toEqual([`${AT}window.api is missing (this build has ${BUILD}).`]);
  });

  it('reads the API as a whole number, its minor 0, or as major.minor, and takes any minor up to this build’s', () => {
    for (const api of [1, '1', '1.0', '1.1', '1.2', '1.3', '1.4', '1.5']) expect(check(withWindow({ window: { ...WINDOW, api } })).manifest?.window).toMatchObject({ api: 1 });
  });

  it('refuses a minor newer than this build’s, another major, and what is no version', () => {
    expect(problems(withWindow({ window: { ...WINDOW, api: NEWER } }))).toEqual([`${AT}window.api ${NEWER} is newer than this build's ${BUILD}: it needs a later version of the app.`]);
    expect(problems(withWindow({ window: { ...WINDOW, api: '2.0' } }))).toEqual([`${AT}window.api 2.0 is not a window API this build has (it has ${BUILD}).`]);
    expect(problems(withWindow({ window: { ...WINDOW, api: 'v1' } }))).toEqual([`${AT}window.api "v1" is not a version: give a whole number or major.minor, such as "${BUILD}".`]);
    expect(problems(withWindow({ window: { ...WINDOW, api: 1.5 } }))).toEqual([`${AT}window.api 1.5 is not a version: give a whole number or major.minor, such as "${BUILD}".`]);
  });

  it('loads at start only where start is true, and refuses a start that is not true or false', () => {
    expect(check(withWindow({ window: WINDOW })).manifest?.window).toMatchObject({ start: false });
    expect(check(withWindow({ window: { ...WINDOW, start: true } })).manifest?.window).toMatchObject({ start: true });
    expect(check(withWindow({ window: { ...WINDOW, start: false } })).manifest?.window).toMatchObject({ start: false });
    expect(problems(withWindow({ window: { ...WINDOW, start: 'yes' } }))).toEqual([`${AT}window.start is not true or false.`]);
  });

  it('refuses opens without window code, opens naming nothing, and a pattern naming a folder', () => {
    expect(problems(sound({}, { opens: { file: ['*.txt'] } }))).toEqual([`${AT}opens is for window code, and window is missing.`]);
    expect(problems(withWindow({ window: WINDOW, opens: {} }))).toEqual([`${AT}opens names nothing: give file patterns, or page: true.`]);
    expect(problems(withWindow({ window: WINDOW, opens: { file: ['notes/*.txt'] } }))).toEqual([`${AT}opens.file[0] notes/*.txt names a folder; give a file's name, such as *.txt.`]);
  });
});

describe('a plugin’s main-side code', () => {
  const withWindow = (rest: Record<string, unknown>): Record<string, unknown> => ({ format: 1, version: '1.4.0', title: 'Notepad', window: { entry: 'window.js', api: 1 }, ...rest });

  it('reads its module beside its window code', () => {
    expect(check(withWindow({ main: { entry: 'main.mjs' } })).manifest).toMatchObject({ main: { entry: 'main.mjs' } });
  });

  it('refuses main without window code, a module that is not JavaScript, and one outside the folder', () => {
    expect(problems({ format: 1, version: '1.4.0', title: 'Notepad', views: ['a.jsonc'], main: { entry: 'main.js' } })).toEqual([`${AT}main is for a plugin with window code, which calls it, and window is missing.`]);
    expect(problems(withWindow({ main: { entry: 'main.ts' } }))).toEqual([`${AT}main.entry main.ts is not a .js or .mjs file.`]);
    expect(problems(withWindow({ main: { entry: '../main.js' } }))).toEqual([`${AT}main.entry ../main.js is not inside the plugin's folder; give a path relative to it.`]);
  });
});

describe('a plugin’s own tokens', () => {
  const withWindow = (tokens: unknown): Record<string, unknown> => ({ format: 1, version: '1.4.0', title: 'Notepad', window: { entry: 'window.js', api: 1 }, tokens });

  it('reads tokens whose values name the app’s tokens and its own', () => {
    expect(check(withWindow({ note: 'var(--accent)', edge: '1px solid var(--acme--pages--note)' })).manifest).toMatchObject({ tokens: { note: 'var(--accent)', edge: '1px solid var(--acme--pages--note)' } });
  });

  it('refuses a name that is no token name, a value that is no text, one naming a token nobody declares, and tokens without window code', () => {
    expect(problems(withWindow({ Note: 'red' }))).toEqual([`${AT}tokens: Note is not lowercase letters and digits in words joined by single dashes.`]);
    expect(problems(withWindow({ note: 'VAR(--Accent-Ish)' }))).toEqual([`${AT}tokens.note names --Accent-Ish, which neither the app nor this plugin declares.`]);
    expect(problems(withWindow({ note: 'var(--acme--pages--note)' }))).toEqual([`${AT}tokens.note names itself.`]);
    expect(problems(withWindow({ note: 3 }))).toEqual([`${AT}tokens.note is not a CSS value.`]);
    expect(problems(withWindow({ note: 'var(--accent-ish)' }))).toEqual([`${AT}tokens.note names --accent-ish, which neither the app nor this plugin declares.`]);
    expect(problems({ format: 1, version: '1.4.0', title: 'Notepad', views: ['a.jsonc'], tokens: { note: 'var(--accent)' } })).toEqual([`${AT}tokens is for window code, which draws with them, and window is missing.`]);
  });
});
