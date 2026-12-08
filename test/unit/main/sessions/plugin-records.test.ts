import { describe, it, expect, vi, afterEach } from 'vitest';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';

vi.mock('electron', async () => (await import('./sessions-home')).electronStub);
vi.mock('../../../../src/main/logs/log', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/main/logs/log')>()),
  ...(await import('./sessions-home')).logStub,
}));
vi.mock('node:os', async () => (await import('./sessions-home')).osStub);

import { PluginRecords, recordsSignature, setRecordFilters, type RecordFilters } from '../../../../src/main/sessions/plugin-records';
import { listedRecords, listSessions } from '../../../../src/main/sessions/sessions';
import type { HandedRecord } from '../../../../src/shared/plugins/contract';
import { jsonl, projectsDir } from './sessions-home';

const call = (id: string, name: string, input: unknown, timestamp = '2026-12-03T10:00:00Z') => ({ type: 'assistant', timestamp, message: { content: [{ type: 'tool_use', id, name, input }] } });
const result = (ids: string[], toolUseResult: unknown, isError = false) => ({
  type: 'user',
  timestamp: '2026-12-03T10:00:07Z',
  message: { content: ids.map((id) => ({ type: 'tool_result', tool_use_id: id, is_error: isError })) },
  toolUseResult,
});

/** What `filters` collect from `events`, read line by line as the listing reads them: only a line the cheap test lets through is parsed. */
function read(filters: RecordFilters, ...events: Record<string, unknown>[]): Record<string, HandedRecord[]> {
  const records = new PluginRecords(filters);
  for (const event of events) {
    const line = JSON.stringify(event);
    if (records.wants(line, line.includes('"type":"user"'), line.includes('"type":"assistant"'))) records.record(event);
  }
  return records.all;
}

describe('PluginRecords', () => {
  it('hands a tool call with its input and time, and its result with its own time where the filter asks for results', () => {
    const filters: RecordFilters = new Map([['pages', [{ tool: 'Artifact', results: true }]]]);
    expect(read(filters, call('t1', 'Artifact', { file_path: 'a.html' }), result(['t1'], { url: 'https://x/a' }))).toEqual({
      pages: [{ kind: 'tool', tool: 'Artifact', id: 't1', at: '2026-12-03T10:00:00Z', input: { file_path: 'a.html' }, result: { error: false, value: { url: 'https://x/a' }, at: '2026-12-03T10:00:07Z' } }],
    });
  });

  it('hands a call without a result where the filter does not ask for one', () => {
    const filters: RecordFilters = new Map([['shell', [{ tool: 'Bash' }]]]);
    expect(read(filters, call('t1', 'Bash', { command: 'ls' }), result(['t1'], 'out'))).toEqual({
      shell: [{ kind: 'tool', tool: 'Bash', id: 't1', at: '2026-12-03T10:00:00Z', input: { command: 'ls' } }],
    });
  });

  it('says a result is an error where the tool_result says so', () => {
    const filters: RecordFilters = new Map([['pages', [{ tool: 'Artifact', results: true }]]]);
    const [handed] = read(filters, call('t1', 'Artifact', {}), result(['t1'], 'refused', true)).pages;
    expect(handed).toMatchObject({ result: { error: true, value: 'refused' } });
  });

  it('hands no result to go by for a call answered by a record holding several results, nor for one not answered yet', () => {
    const filters: RecordFilters = new Map([['pages', [{ tool: 'Artifact', results: true }]]]);
    const handed = read(filters, call('t1', 'Artifact', {}), call('t2', 'Artifact', {}), call('t3', 'Artifact', {}), result(['t1', 't2'], { url: 'https://x/a' })).pages;
    expect(handed.map((record) => record.kind === 'tool' && record.result)).toEqual([null, null, null]);
  });

  it('hands a call only where its input holds what the filter names', () => {
    const filters: RecordFilters = new Map([['github', [{ tool: 'Bash', contains: 'gh pr' }]]]);
    const handed = read(filters, call('t1', 'Bash', { command: 'ls' }), call('t2', 'Bash', { command: 'gh pr create --title "x"' })).github;
    expect(handed.map((record) => record.kind === 'tool' && record.id)).toEqual(['t2']);
  });

  it('hands a Claude Code record of the type a filter names, whole', () => {
    const link = { type: 'pr-link', prNumber: 7, prUrl: 'https://github.com/o/r/pull/7' };
    const filters: RecordFilters = new Map([['github', [{ record: 'pr-link' }]]]);
    expect(read(filters, { type: 'user', message: { content: 'hi' } }, link)).toEqual({ github: [{ kind: 'record', record: link }] });
  });

  it('hands a record of the type a filter names only where it holds what the filter names', () => {
    const asked = { type: 'user', message: { content: '<command-name>/research</command-name> <command-args>sc-12</command-args>' } };
    const filters: RecordFilters = new Map([['tracker', [{ record: 'user', contains: '<command-args>' }]]]);
    expect(read(filters, { type: 'user', message: { content: 'hi' } }, asked)).toEqual({ tracker: [{ kind: 'record', record: asked }] });
  });

  it('hands no record without what its filter names, even where another plugin’s filter lets its line through', () => {
    const filters: RecordFilters = new Map([
      ['tracker', [{ record: 'user', contains: '<command-args>' }]],
      ['all', [{ record: 'user' }]],
    ]);
    const plain = { type: 'user', message: { content: 'hi' } };
    expect(read(filters, plain)).toEqual({ all: [{ kind: 'record', record: plain }] });
  });

  it('hands each plugin its own records, once each even where two of its filters match', () => {
    const filters: RecordFilters = new Map([
      ['a', [{ tool: 'Bash' }, { tool: 'Bash', contains: 'ls' }]],
      ['b', [{ tool: 'Read' }]],
    ]);
    const got = read(filters, call('t1', 'Bash', { command: 'ls' }), call('t2', 'Read', { file_path: 'x' }));
    expect(Object.fromEntries(Object.entries(got).map(([plugin, records]) => [plugin, records.map((record) => record.kind === 'tool' && record.id)]))).toEqual({ a: ['t1'], b: ['t2'] });
  });

  it('reads no call from a record that is not claude’s own, such as a replayed request', () => {
    const filters: RecordFilters = new Map([['shell', [{ tool: 'Bash' }]]]);
    expect(read(filters, { type: 'api-request-blob', message: { content: [{ type: 'tool_use', id: 't1', name: 'Bash', input: {} }] } })).toEqual({});
  });
});

describe('the records a listing reads', () => {
  afterEach(() => setRecordFilters(new Map()));

  it('keeps no key of its own while there is no plugin, so the cache reads as before', () => {
    setRecordFilters(new Map());
    expect(recordsSignature()).toBe('');
  });

  it('reads each listed session’s records for a plugin, and reads a transcript again once a plugin asks for something new', async () => {
    const dir = path.join(projectsDir, '-plugin-records');
    await fs.mkdir(dir, { recursive: true });
    const id = 'aaaaaaaa-0000-0000-0000-000000000001';
    await fs.writeFile(path.join(dir, `${id}.jsonl`), jsonl({ type: 'user', uuid: 'u1', cwd: '/x', message: { content: 'go' } }, call('t1', 'Bash', { command: 'ls' })));
    await listSessions();
    expect(listedRecords().get(id)).toEqual({});
    setRecordFilters(new Map([['shell', [{ tool: 'Bash' }]]]));
    await listSessions();
    expect(listedRecords().get(id)).toEqual({ shell: [{ kind: 'tool', tool: 'Bash', id: 't1', at: '2026-12-03T10:00:00Z', input: { command: 'ls' } }] });
  });
});
