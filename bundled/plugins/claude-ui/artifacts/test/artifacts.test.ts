import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { artifactLinks } from '../artifacts';
import type { HandedRecord } from '@claude-ui/plugin-kit';
import { readPlugin } from '@claude-ui/plugin-kit/testing';

type Result = Extract<HandedRecord, { kind: 'tool' }>['result'];

const call = (id: string, input: unknown, result: Result): HandedRecord => ({ kind: 'tool', tool: 'Artifact', id, at: '2026-02-01T08:59:00.000Z', input, result });
const answered = (value: unknown, at = '2026-02-01T09:00:00.000Z', error = false): Result => ({ error, value, at });
const page = (name: string, title: unknown, seq?: number) => ({ url: `https://claude.ai/artifact/${name}`, path: `/pad/${name}.html`, title, ...(seq === undefined ? {} : { seq }) });

describe('artifactLinks', () => {
  it('links each page once at its latest publish, the one published last first, keyed by its url, with its title and version, opening in the Editor from its file at its result’s time', () => {
    const links = artifactLinks([
      call('p1', { file_path: '/pad/one.html' }, answered(page('one', 'First Mockup', 1), '2026-02-02T09:00:00.000Z')),
      call('p2', { file_path: '/pad/two.html', action: 'publish' }, answered(page('two', 'Early Page'), '2026-02-03T09:00:00.000Z')),
      call('p3', { file_path: '/pad/one.html' }, answered(page('one', 'First Mockup Again', 2), '2026-02-04T09:00:00.000Z')),
    ]);
    expect(links).toEqual([
      { key: 'https://claude.ai/artifact/one', label: 'First Mockup Again · v2', opens: { url: 'https://claude.ai/artifact/one', editor: { source: '/pad/one.html', at: '2026-02-04T09:00:00.000Z', title: 'First Mockup Again', seq: 2 } } },
      { key: 'https://claude.ai/artifact/two', label: 'Early Page', opens: { url: 'https://claude.ai/artifact/two', editor: { source: '/pad/two.html', at: '2026-02-03T09:00:00.000Z', title: 'Early Page', seq: null } } },
    ]);
  });

  it('links no read, asset upload or start from a type, though each result names a url', () => {
    expect(
      artifactLinks([
        call('r1', { action: 'read', url: 'https://claude.ai/artifact/read' }, answered(page('read', 'Read Only'))),
        call('a1', { file_path: '/pad/x.png', asset: true, url: 'https://claude.ai/artifact/asset' }, answered(page('asset', 'Asset'))),
        call('t1', { type_url: 'https://claude.ai/artifact/type', title: 'Typed' }, answered(page('typed', 'Typed'))),
      ]),
    ).toEqual([]);
  });

  it('links no publish that failed, has no result to go by, or whose result names no url or file', () => {
    expect(
      artifactLinks([
        call('e1', { file_path: '/pad/err.html' }, answered(page('err', 'Failed'), undefined, true)),
        call('m1', { file_path: '/pad/multi.html' }, null),
        call('n1', { file_path: '/pad/none.html' }, undefined),
        call('u1', { file_path: '/pad/nourl.html' }, answered({ path: '/pad/nourl.html', title: 'No url' })),
        call('f1', { file_path: '/pad/nofile.html' }, answered({ url: 'https://claude.ai/artifact/nofile', title: 'No file' })),
      ]),
    ).toEqual([]);
  });

  it('names a page by its url where its title is blank or missing', () => {
    expect(artifactLinks([call('p1', {}, answered(page('blank', '  ')))]).map((link) => link.label)).toEqual(['https://claude.ai/artifact/blank']);
  });
});

describe('the artifact kind', () => {
  it('lets a page load scripts from the hosts claude.ai lets an artifact load them from, and stylesheets and fonts from Google Fonts', async () => {
    const plugin = await readPlugin(path.resolve(__dirname, '..'));
    expect(plugin.problems).toEqual([]);
    expect(plugin.manifest?.links?.kinds[0]?.page).toEqual({
      scripts: ['https://cdnjs.cloudflare.com', 'https://cdn.jsdelivr.net/npm/', 'https://unpkg.com', 'https://cdn.tailwindcss.com', 'https://code.jquery.com'],
      styles: ['https://fonts.googleapis.com'],
      fonts: ['https://fonts.gstatic.com'],
    });
  });
});
