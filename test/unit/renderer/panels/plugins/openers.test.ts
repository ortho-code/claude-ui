import { describe, expect, it } from 'vitest';
import type { Openable } from '../../../../../src/shared/opening';
import { open, registerOpener } from '../../../../../src/renderer/panels/plugins/openers';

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
