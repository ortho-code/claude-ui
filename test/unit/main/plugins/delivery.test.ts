import { describe, it, expect } from 'vitest';
import { afterRun, deliveryFor, emptyLinks, type LinksFile, type ListedRecords } from '../../../../src/main/plugins/delivery';
import type { HandedRecord } from '../../../../src/shared/plugins/contract';
import type { StoredLink } from '../../../../src/shared/plugins/stored-link';

const call = (id: string): HandedRecord => ({ kind: 'tool', tool: 'Artifact', id, at: '', input: {} });
const link = (key: string): StoredLink => ({ kind: 'page', key, label: key, details: [], muted: false, opens: { url: key }, role: null, settled: null });
const listing = (bySession: Record<string, HandedRecord[]>): ListedRecords => new Map(Object.entries(bySession).map(([id, records]) => [id, { pages: records }]));

/** The stored links after a run of `pages` handed what is listed now, printing `output`. */
function ran(stored: LinksFile, listed: ListedRecords, output: Record<string, StoredLink[]>, revision = 'r1'): LinksFile {
  const delivery = deliveryFor('pages', true, revision, stored, listed, false)!;
  return afterRun(stored, delivery, output, revision, true, listed).next;
}

describe('deliveryFor', () => {
  it('hands every session, each with all its records, on a plugin’s first run', () => {
    const delivery = deliveryFor('pages', true, 'r1', emptyLinks(), listing({ s1: [call('a')], s2: [] }), false);
    expect(delivery?.file).toEqual({ version: 1, full: true, sessions: { s1: [call('a')], s2: [] } });
  });

  it('then hands only a session whose records changed, with all of them', () => {
    const stored = ran(emptyLinks(), listing({ s1: [call('a')], s2: [] }), {});
    const delivery = deliveryFor('pages', true, 'r1', stored, listing({ s1: [call('a'), call('b')], s2: [] }), false);
    expect(delivery?.file).toEqual({ version: 1, full: false, sessions: { s1: [call('a'), call('b')] } });
  });

  it('hands nothing, and asks for no run, when no record changed', () => {
    const listed = listing({ s1: [call('a')] });
    expect(deliveryFor('pages', true, 'r1', ran(emptyLinks(), listed, {}), listed, false)).toBeNull();
  });

  it('runs a plugin its interval asks for even when no record changed, handing it no session', () => {
    const listed = listing({ s1: [call('a')] });
    expect(deliveryFor('pages', true, 'r1', ran(emptyLinks(), listed, {}), listed, true)?.file).toEqual({ version: 1, full: false, sessions: {} });
  });

  it('hands the same sessions again after a run that failed, since nothing was stored', () => {
    const stored = ran(emptyLinks(), listing({ s1: [call('a')] }), {});
    const changed = listing({ s1: [call('a'), call('b')] });
    const first = deliveryFor('pages', true, 'r1', stored, changed, false);
    expect(deliveryFor('pages', true, 'r1', stored, changed, false)).toEqual(first);
  });

  it('hands every session again once the plugin changed', () => {
    const listed = listing({ s1: [call('a')], s2: [] });
    expect(deliveryFor('pages', true, 'r2', ran(emptyLinks(), listed, {}), listed, false)?.file).toEqual({ version: 1, full: true, sessions: { s1: [call('a')], s2: [] } });
  });

  it('hands a plugin that reads no records every session, with none, every run', () => {
    const listed = listing({ s1: [call('a')] });
    const stored = afterRun(emptyLinks(), deliveryFor('todo', false, 'r1', emptyLinks(), listed, true)!, {}, 'r1', false, listed).next;
    expect(deliveryFor('todo', false, 'r1', stored, listed, false)?.file).toEqual({ version: 1, full: true, sessions: { s1: [] } });
  });
});

describe('afterRun', () => {
  it('replaces the links of a session the output names, and keeps those of one it does not', () => {
    const first = ran(emptyLinks(), listing({ s1: [call('a')], s2: [call('b')] }), { s1: [link('a')], s2: [link('b')] });
    const second = ran(first, listing({ s1: [call('a'), call('c')], s2: [call('b')] }), { s1: [link('c'), link('a')] });
    expect(second.sessions).toEqual({ s1: [link('c'), link('a')], s2: [link('b')] });
  });

  it('after a run handed every session, keeps only what it printed', () => {
    const first = ran(emptyLinks(), listing({ s1: [call('a')], s2: [call('b')] }), { s1: [link('a')], s2: [link('b')] });
    expect(ran(first, listing({ s1: [call('a')], s2: [call('b')] }), { s1: [link('a')] }, 'r2').sessions).toEqual({ s1: [link('a')] });
  });

  it('drops a session the output gives no links, and one the listing no longer has', () => {
    const first = ran(emptyLinks(), listing({ s1: [call('a')], s2: [call('b')] }), { s1: [link('a')], s2: [link('b')] });
    const second = ran(first, listing({ s1: [] }), { s1: [] });
    expect(second.sessions).toEqual({});
    expect(Object.keys(second.delivered)).toEqual(['s1']);
  });

  it('leaves out, and names, a session the output names that the listing does not have', () => {
    const listed = listing({ s1: [call('a')] });
    const delivery = deliveryFor('pages', true, 'r1', emptyLinks(), listed, false)!;
    const { next, unknown } = afterRun(emptyLinks(), delivery, { s1: [link('a')], gone: [link('x')] }, 'r1', true, listed);
    expect(next.sessions).toEqual({ s1: [link('a')] });
    expect(unknown).toEqual(['gone']);
  });

  it('keeps every session a plugin names before any listing, since none is known to be gone', () => {
    const delivery = deliveryFor('todo', false, 'r1', emptyLinks(), null, true)!;
    expect(afterRun(emptyLinks(), delivery, { s9: [link('t')] }, 'r1', false, null).next.sessions).toEqual({ s9: [link('t')] });
  });
});
