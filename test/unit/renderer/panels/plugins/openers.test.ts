import { describe, expect, it } from 'vitest';
import type { Openable } from '../../../../../src/shared/opening';
import { chooseOpener, open, registerOpener, registerPluginOpener, showing, shownNow, tellOpeners, unsay, watchShown, type OpeningPlugin } from '../../../../../src/renderer/panels/plugins/openers';

const url: Openable = { kind: 'url', url: 'https://example.com/' };

describe('the openers', () => {
  it('hand a thing to the opener of its kind alone', () => {
    const opened: string[] = [];
    const stopUrls = registerOpener('url', (thing) => opened.push(`url ${thing.url}`));
    const stopFiles = registerOpener('file', (thing) => opened.push(`file ${thing.path}`));
    open(url);
    expect(opened).toEqual(['url https://example.com/']);
    stopUrls();
    stopFiles();
  });

  it('open nothing once the opener is taken away', () => {
    const opened: Openable[] = [];
    registerOpener('url', (thing) => opened.push(thing))();
    open(url);
    expect(opened).toEqual([]);
  });

  it('leave a later opener of the kind in place when an earlier one is taken away', () => {
    const opened: string[] = [];
    const stopFirst = registerOpener('url', () => opened.push('first'));
    const stopSecond = registerOpener('url', () => opened.push('second'));
    stopFirst();
    open(url);
    expect(opened).toEqual(['second']);
    stopSecond();
  });

  it('give a file to the next choice when the plugin chosen does not load, the plugin the app ships among them', async () => {
    const opened: string[] = [];
    const stop = registerPluginOpener('zeta/editor', 'file', (thing) => opened.push(`editor ${thing.path}`));
    tellOpeners({
      choose: (_thing, _hasOwn, passing = []) => (passing.includes('acme/broken') ? 'zeta/editor' : 'acme/broken'),
      load: (plugin) => Promise.resolve(plugin !== 'acme/broken'),
      guard: (_plugin, _where, call) => call(),
    });
    open(fileAt('/p/a.ts'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(opened).toEqual(['editor /p/a.ts']);
    stop();
  });
});

const fileAt = (path: string): Openable => ({ kind: 'file', path, keep: false, spot: null, session: null });
const page: Openable = { kind: 'page', session: 's1', url: 'https://example.com/a', title: 'A', seq: null, source: '/pad/a.html' };
const notepad: OpeningPlugin = { name: 'acme/notepad', opens: { file: ['*.txt', 'NOTES'], page: false }, bundled: false };
const viewer: OpeningPlugin = { name: 'acme/viewer', opens: { file: ['*'], page: true }, bundled: false };
/** A plugin the app ships, named after the others so only its being shipped puts it first. */
const shipped: OpeningPlugin = { name: 'zeta/editor', opens: { file: ['*'], page: true }, bundled: true };

describe('chooseOpener', () => {
  it('takes the plugin openers names for the kind, where it opens the thing, over the app’s own', () => {
    expect(chooseOpener(fileAt('/p/notes.txt'), [notepad, viewer], { file: 'acme/notepad' }, true)).toBe('acme/notepad');
    expect(chooseOpener(fileAt('/p/a.ts'), [notepad, viewer], { file: 'acme/notepad' }, true)).toBeNull();
  });

  it('leaves to the app’s own opener what openers does not name, and else takes the first plugin that opens it, by name', () => {
    expect(chooseOpener(fileAt('/p/notes.txt'), [viewer, notepad], {}, true)).toBeNull();
    expect(chooseOpener(fileAt('/p/notes.txt'), [viewer, notepad], {}, false)).toBe('acme/notepad');
    expect(chooseOpener(page, [notepad, viewer], {}, false)).toBe('acme/viewer');
  });

  it('takes a plugin the app ships as the app\'s own, over the others by name, unless the settings name another', () => {
    expect(chooseOpener(fileAt('/p/notes.txt'), [notepad, viewer, shipped], {}, false)).toBe('zeta/editor');
    expect(chooseOpener(page, [viewer, shipped], {}, false)).toBe('zeta/editor');
    expect(chooseOpener(fileAt('/p/notes.txt'), [notepad, shipped], { file: 'acme/notepad' }, false)).toBe('acme/notepad');
    expect(chooseOpener(fileAt('/p/notes.txt'), [notepad, shipped], {}, true)).toBeNull();
  });

  it('matches a file by its name alone, `*` standing for any characters and nothing else special', () => {
    expect(chooseOpener(fileAt('/p/NOTES'), [notepad], {}, false)).toBe('acme/notepad');
    expect(chooseOpener(fileAt('/p/notesXtxt'), [notepad], {}, false)).toBeNull();
    expect(chooseOpener(fileAt('/p.txt/notes'), [notepad], {}, false)).toBeNull();
  });

  it('leaves a web address to the app', () => {
    expect(chooseOpener({ kind: 'url', url: 'https://example.com' }, [viewer], { file: 'acme/viewer' }, false)).toBeNull();
  });
});

describe('the file on show', () => {
  it('is the file the opener of files last said it shows, and those watching are told of a change, not of the same file said again', () => {
    let told = 0;
    const stop = watchShown(() => told++);
    showing({ path: '/repo/a.ts', root: '/repo' });
    showing({ path: '/repo/a.ts', root: '/repo' });
    expect(shownNow()).toEqual({ path: '/repo/a.ts', root: '/repo' });
    showing(null);
    expect(shownNow()).toBeNull();
    expect(told).toBe(2);
    stop();
    showing({ path: '/repo/b.ts', root: null });
    expect(told).toBe(2);
    showing(null);
  });

  it('is taken back as a plugin goes only where that plugin said it last', () => {
    showing({ path: '/repo/a.ts', root: '/repo' }, 'acme/one');
    showing({ path: '/repo/b.ts', root: '/repo' }, 'acme/two');
    unsay('acme/one');
    expect(shownNow()).toEqual({ path: '/repo/b.ts', root: '/repo' });
    unsay('acme/two');
    expect(shownNow()).toBeNull();
  });
});
