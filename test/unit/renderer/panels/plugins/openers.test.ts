import { describe, expect, it } from 'vitest';
import type { Openable } from '../../../../../src/shared/opening';
import { chooseOpener, open, registerOpener, type OpeningPlugin } from '../../../../../src/renderer/panels/plugins/openers';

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
});

const fileAt = (path: string): Openable => ({ kind: 'file', path, keep: false, spot: null, session: null });
const page: Openable = { kind: 'page', session: 's1', url: 'https://example.com/a', title: 'A', seq: null, source: '/pad/a.html' };
const notepad: OpeningPlugin = { name: 'acme/notepad', opens: { file: ['*.txt', 'NOTES'], page: false } };
const viewer: OpeningPlugin = { name: 'acme/viewer', opens: { file: ['*'], page: true } };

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

  it('matches a file by its name alone, `*` standing for any characters and nothing else special', () => {
    expect(chooseOpener(fileAt('/p/NOTES'), [notepad], {}, false)).toBe('acme/notepad');
    expect(chooseOpener(fileAt('/p/notesXtxt'), [notepad], {}, false)).toBeNull();
    expect(chooseOpener(fileAt('/p.txt/notes'), [notepad], {}, false)).toBeNull();
  });

  it('leaves a web address to the app', () => {
    expect(chooseOpener({ kind: 'url', url: 'https://example.com' }, [viewer], { file: 'acme/viewer' }, false)).toBeNull();
  });
});
