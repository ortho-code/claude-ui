import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { artifactLinks } from '../artifacts';
import type { HandedRecord } from '@ortho-code/claude-ui-plugin-kit';
import { readPlugin } from '@ortho-code/claude-ui-plugin-kit/testing';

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
      { key: 'https://claude.ai/artifact/one', label: 'First Mockup Again · v2', opens: { url: 'https://claude.ai/artifact/one', page: { source: '/pad/one.html', at: '2026-02-04T09:00:00.000Z', title: 'First Mockup Again', seq: 2 } } },
      { key: 'https://claude.ai/artifact/two', label: 'Early Page', opens: { url: 'https://claude.ai/artifact/two', page: { source: '/pad/two.html', at: '2026-02-03T09:00:00.000Z', title: 'Early Page', seq: null } } },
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

describe('artifactLinks, from the artifacts MCP server', () => {
  const files = (id: string, input: unknown, result: Result): HandedRecord => ({ kind: 'tool', tool: 'mcp__claude-artifacts__publish_files', id, at: '2026-02-01T08:59:00.000Z', input, result });
  const served = (name: string, ...extra: string[]) => ({ files: [...extra.map((as) => ({ as, path: `/pad/${name}/${as}` })), { as: 'index.html', path: `/pad/${name}/index.html` }] });
  const said = (fields: unknown): unknown => [{ type: 'text', text: JSON.stringify(fields) }, { type: 'text', text: 'Once this session’s watch on this artifact connects, …' }];
  const artifact = (name: string, title: string, seq: number) => ({ slug: `slug-${name}`, url: `https://claude.ai/artifact/${name}`, title, seq, version: `v${seq}` });

  it('links each artifact once at its latest publish, opening in the Editor from the file it served as its page', () => {
    const links = artifactLinks([
      files('p1', { ...served('one', 'logo.svg'), title: 'First Mockup' }, answered(said(artifact('one', 'First Mockup', 1)), '2026-02-02T09:00:00.000Z')),
      files('p2', { ...served('two'), title: 'Second' }, answered(said(artifact('two', 'Second', 1)), '2026-02-03T09:00:00.000Z')),
      files('p3', { slug: 'slug-one', base_version: 'v1', ...served('one') }, answered(said(artifact('one', 'First Mockup', 2)), '2026-02-04T09:00:00.000Z')),
    ]);
    expect(links).toEqual([
      { key: 'https://claude.ai/artifact/one', label: 'First Mockup · v2', opens: { url: 'https://claude.ai/artifact/one', page: { source: '/pad/one/index.html', at: '2026-02-04T09:00:00.000Z', title: 'First Mockup', seq: 2 } } },
      { key: 'https://claude.ai/artifact/two', label: 'Second · v1', opens: { url: 'https://claude.ai/artifact/two', page: { source: '/pad/two/index.html', at: '2026-02-03T09:00:00.000Z', title: 'Second', seq: 1 } } },
    ]);
  });

  it('keeps the page’s file from an earlier publish where a republish served only other files, which the server keeps', () => {
    const links = artifactLinks([
      files('p1', served('one'), answered(said(artifact('one', 'Page', 1)), '2026-02-02T09:00:00.000Z')),
      files('p2', { slug: 'slug-one', files: [{ as: 'logo.svg', path: '/pad/one/logo.svg' }] }, answered(said(artifact('one', 'Page', 2)), '2026-02-03T09:00:00.000Z')),
    ]);
    expect(links.map((link) => link.opens)).toEqual([{ url: 'https://claude.ai/artifact/one', page: { source: '/pad/one/index.html', at: '2026-02-03T09:00:00.000Z', title: 'Page', seq: 2 } }]);
  });

  it('opens on claude.ai only an artifact whose page was never served from a file this session named', () => {
    const links = artifactLinks([files('p1', { slug: 'slug-one', files: [{ as: 'logo.svg', path: '/pad/one/logo.svg' }] }, answered(said(artifact('one', 'Page', 3))))]);
    expect(links).toEqual([{ key: 'https://claude.ai/artifact/one', label: 'Page · v3', opens: { url: 'https://claude.ai/artifact/one' } }]);
  });

  it('links no publish that failed, has no result to go by, or whose result is not the artifact it published', () => {
    expect(
      artifactLinks([
        files('e1', served('err'), answered(said(artifact('err', 'Failed', 1)), undefined, true)),
        files('m1', served('multi'), null),
        files('n1', served('none'), undefined),
        files('t1', served('text'), answered([{ type: 'text', text: 'Conflict: the live version is v2.' }])),
        files('u1', served('nourl'), answered(said({ slug: 'slug-nourl', title: 'No url', seq: 1 }))),
      ]),
    ).toEqual([]);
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
