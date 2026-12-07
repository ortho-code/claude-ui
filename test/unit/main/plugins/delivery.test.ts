import { describe, it, expect } from 'vitest';
import { afterRun, deliveryFor, emptyLinks, type LinksFile, type ListedRecords, type RunOutput } from '../../../../src/main/plugins/delivery';
import type { HandedRecord } from '../../../../src/shared/plugins/contract';
import type { StoredLink } from '../../../../src/shared/plugins/stored-link';

const call = (id: string): HandedRecord => ({ kind: 'tool', tool: 'Artifact', id, at: '', input: {} });
const link = (key: string): StoredLink => ({ kind: 'page', key, label: key, details: [], muted: false, opens: { url: key }, role: null, settled: null });
/** A run's output: `sessions`, and nothing known of their links unless `more` says it. */
const printed = (sessions: Record<string, StoredLink[]>, more: Partial<RunOutput> = {}): RunOutput => ({ sessions, known: {}, problem: null, ...more });
const listing = (bySession: Record<string, HandedRecord[]>): ListedRecords => new Map(Object.entries(bySession).map(([id, records]) => [id, { pages: records }]));

/** The stored links after a run of `pages` handed what is listed now, printing `output`. */
function ran(stored: LinksFile, listed: ListedRecords, sessions: Record<string, StoredLink[]>, revision = 'r1', more: Partial<RunOutput> = {}): LinksFile {
  const delivery = deliveryFor('pages', true, revision, stored, listed, false)!;
  return afterRun(stored, delivery, printed(sessions, more), revision, true, listed).next;
}

describe('deliveryFor', () => {
  it('hands every session, each with all its records, on a plugin’s first run', () => {
    const delivery = deliveryFor('pages', true, 'r1', emptyLinks(), listing({ s1: [call('a')], s2: [] }), false);
    expect(delivery?.file).toEqual({ version: 1, full: true, sessions: { s1: [call('a')], s2: [] }, held: {} });
  });

  it('hands each session its held links of the plugin’s kinds, hands again a session whose held links changed, and hashes one held to none as before', () => {
    const listed = listing({ s1: [call('a')], s2: [] });
    const ticket = { kind: 'ticket', url: 'https://tracker.example/T-1' };
    const other = { kind: 'page-of-another', url: 'https://x/1' };
    const first = deliveryFor('pages', true, 'r1', emptyLinks(), listed, false, { s1: [ticket, other] }, ['ticket'])!;
    expect(first.file.held).toEqual({ s1: [ticket] });
    expect(first.hashes.s2).toBe(deliveryFor('pages', true, 'r1', emptyLinks(), listed, false)!.hashes.s2);
    const stored = afterRun(emptyLinks(), first, printed({}), 'r1', true, listed).next;
    expect(deliveryFor('pages', true, 'r1', stored, listed, false, { s1: [ticket, other] }, ['ticket'])).toBeNull();
    expect(deliveryFor('pages', true, 'r1', stored, listed, false, { s1: [ticket], s2: [ticket] }, ['ticket'])?.file).toEqual({ version: 1, full: false, sessions: { s2: [] }, held: { s2: [ticket] } });
  });

  it('then hands only a session whose records changed, with all of them', () => {
    const stored = ran(emptyLinks(), listing({ s1: [call('a')], s2: [] }), {});
    const delivery = deliveryFor('pages', true, 'r1', stored, listing({ s1: [call('a'), call('b')], s2: [] }), false);
    expect(delivery?.file).toEqual({ version: 1, full: false, sessions: { s1: [call('a'), call('b')] }, held: {} });
  });

  it('hands nothing, and asks for no run, when no record changed', () => {
    const listed = listing({ s1: [call('a')] });
    expect(deliveryFor('pages', true, 'r1', ran(emptyLinks(), listed, {}), listed, false)).toBeNull();
  });

  it('runs a plugin its interval asks for even when no record changed, handing it no session', () => {
    const listed = listing({ s1: [call('a')] });
    expect(deliveryFor('pages', true, 'r1', ran(emptyLinks(), listed, {}), listed, true)?.file).toEqual({ version: 1, full: false, sessions: {}, held: {} });
  });

  it('hands the same sessions again after a run that failed, since nothing was stored', () => {
    const stored = ran(emptyLinks(), listing({ s1: [call('a')] }), {});
    const changed = listing({ s1: [call('a'), call('b')] });
    const first = deliveryFor('pages', true, 'r1', stored, changed, false);
    expect(deliveryFor('pages', true, 'r1', stored, changed, false)).toEqual(first);
  });

  it('hands every session again once the plugin changed', () => {
    const listed = listing({ s1: [call('a')], s2: [] });
    expect(deliveryFor('pages', true, 'r2', ran(emptyLinks(), listed, {}), listed, false)?.file).toEqual({ version: 1, full: true, sessions: { s1: [call('a')], s2: [] }, held: {} });
  });

  it('hands a plugin that reads no records every session, with none, every run', () => {
    const listed = listing({ s1: [call('a')] });
    const stored = afterRun(emptyLinks(), deliveryFor('todo', false, 'r1', emptyLinks(), listed, true)!, printed({}), 'r1', false, listed).next;
    expect(deliveryFor('todo', false, 'r1', stored, listed, false)?.file).toEqual({ version: 1, full: true, sessions: { s1: [] }, held: {} });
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
    const { next, unknown } = afterRun(emptyLinks(), delivery, printed({ s1: [link('a')], gone: [link('x')] }), 'r1', true, listed);
    expect(next.sessions).toEqual({ s1: [link('a')] });
    expect(unknown).toEqual(['gone']);
  });

  it('keeps what is known of each key printed over what was known, forgets a key printed null, and keeps the last problem said', () => {
    const listed = listing({ s1: [call('a')], s2: [call('b')] });
    const first = ran(emptyLinks(), listed, { s1: [link('a')], s2: [link('b')] }, 'r1', { known: { page: { a: { label: 'A' }, b: { label: 'B' } } }, problem: 'offline' });
    const second = ran(first, listing({ s1: [call('a'), call('c')], s2: [call('b')] }), {}, 'r1', { known: { page: { a: { label: 'A2' }, b: null } } });
    expect(first.problem).toBe('offline');
    expect(second.known).toEqual({ page: { a: { label: 'A2' } } });
    expect(second.problem).toBeNull();
  });

  it('keeps only what is known of a key a stored session links, and after a run handed every session only what it printed', () => {
    const listed = listing({ s1: [call('a')], s2: [call('b')] });
    const first = ran(emptyLinks(), listed, { s1: [link('a')], s2: [link('b')] }, 'r1', { known: { page: { a: { label: 'A' }, b: { label: 'B' }, nowhere: { label: 'N' } } } });
    expect(Object.keys(first.known.page)).toEqual(['a', 'b']);
    const full = ran(first, listed, { s1: [link('a')], s2: [link('b')] }, 'r2', { known: { page: { a: { label: 'A' } } } });
    expect(full.known).toEqual({ page: { a: { label: 'A' } } });
  });

  it('keeps every session a plugin names before any listing, since none is known to be gone', () => {
    const delivery = deliveryFor('todo', false, 'r1', emptyLinks(), null, true)!;
    expect(afterRun(emptyLinks(), delivery, printed({ s9: [link('t')] }), 'r1', false, null).next.sessions).toEqual({ s9: [link('t')] });
  });
});
