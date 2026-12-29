import { describe, expect, it } from 'vitest';
import * as path from 'node:path';
import { pluginAbout } from '../../../../src/shared/plugins/about';
import { checkPluginManifest } from '../../../../src/shared/plugins/manifest';
import type { NeedsYouFile } from '../../../../src/shared/status/needs-you';

const kind = (id: string, many: string): object => ({ id, icon: 'list', one: id, many, how: 'here', menu: many });

/** A plugin named acme/`name` whose manifest gives `parts`. */
const plugin = (name: string, parts: object, needsYou: NeedsYouFile[] = [], views: object[] = []): Parameters<typeof pluginAbout>[0] => {
  const { manifest, problems } = checkPluginManifest(`acme/${name}`, path.join('/plugins/acme', name), { format: 1, version: '1.0.0', title: name, ...parts });
  expect(problems).toEqual([]);
  return { name: `acme/${name}`, manifest: manifest!, needsYou, views: views.map((json, at) => ({ name: `views/${at}.jsonc`, json })) };
};

describe('what a plugin says of itself', () => {
  it('names what its files add: reasons by their count, categories and views by name', () => {
    const file = (json: object): NeedsYouFile => ({ name: 'a.jsonc', json });
    const parts = { needsYou: ['needs-you/a.jsonc'], views: ['views/a.jsonc'], links: { kinds: [kind('ticket', 'tickets')], run: 'links.mjs' } };
    const read = plugin('tracker', parts, [file({ kind: 'type' }), file({ kind: 'type' }), file({ kind: 'category', label: 'Ready' })], [{ name: 'Mine' }, { name: 'Late' }, { name: 'All' }, {}]);
    expect(pluginAbout(read, []).adds).toEqual(['links to tickets', '2 reasons a session needs you', 'the category Ready', 'the views Mine, Late and All']);
  });

  it('names the kind of another plugin it adds links to by that kind’s own word', () => {
    const tracker = plugin('tracker', { links: { kinds: [kind('ticket', 'tickets')], run: 'links.mjs' } });
    const board = plugin('board', { requires: ['acme/tracker'], links: { adds: ['acme/tracker/ticket'], run: 'links.mjs' } });
    expect(pluginAbout(board, tracker.manifest.links!.kinds).adds).toEqual(['links to tickets']);
  });

  it('says nothing is added where its files add nothing', () => {
    const quiet = plugin('quiet', { description: 'Waits.', author: 'Acme', options: [{ name: 'ask', kind: 'on-off', default: true, words: 'Ask' }], window: { entry: 'window.js', api: 1 } });
    expect(pluginAbout(quiet, [])).toEqual({ version: '1.0.0', description: 'Waits.', author: 'Acme', adds: [], requires: [] });
  });
});
