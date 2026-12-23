import { describe, it, expect, vi } from 'vitest';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { metaDir, useMetaDir, writeMetaFile } from '../sessions/meta-fixture';

vi.mock('electron', async () => (await import('../sessions/meta-fixture')).electronStub);

import { clearNeedsYou, getNeedsYou, getNeedsYouHistory, markNeedsYou, restoreNeedsYou, settleNeedsYouOf } from '../../../../src/main/status/marks';
import { finish, purgeSession, setHeldSessions } from '../../../../src/main/sessions/meta';

useMetaDir();

describe('sessions that need you', () => {
  it('are marked with every reason and since when, one of a kind replacing the last, and taken off one session at a time', async () => {
    expect(await getNeedsYou()).toEqual({});
    await markNeedsYou(['a', 'b'], [{ type: 'app.was-running', at: 1, how: 'ended' }]);
    await markNeedsYou(['a'], [{ type: 'acme/later/nudge', at: 2 }]);
    await markNeedsYou(['a'], [{ type: 'app.was-running', at: 3, how: 'quit' }]);
    expect(await getNeedsYou()).toEqual({
      a: [
        { type: 'acme/later/nudge', at: 2 },
        { type: 'app.was-running', at: 3, how: 'quit' },
      ],
      b: [{ type: 'app.was-running', at: 1, how: 'ended' }],
    });
    await clearNeedsYou('a', 'cleared');
    expect(Object.keys(await getNeedsYou())).toEqual(['b']);
  });

  // Kept per session, not per tab: a mark outlives the tabs being written again, as every launch writes them.
  it('stay through the open tabs being written', async () => {
    await markNeedsYou(['a'], [{ type: 'app.was-running', at: 1, how: 'quit' }]);
    await setHeldSessions(['b'], []);
    expect(Object.keys(await getNeedsYou())).toEqual(['a']);
  });

  it('are taken off by a finish, and forgotten by a delete', async () => {
    await markNeedsYou(['a', 'b'], [{ type: 'app.was-running', at: 1, how: 'quit' }]);
    await finish(['a']);
    await purgeSession('b');
    expect(await getNeedsYou()).toEqual({});
  });

  it('are none in a file written before they were kept, and a reason this build does not fire or without what it needs is dropped', async () => {
    await writeMetaFile({ version: 3 });
    expect(await getNeedsYou()).toEqual({});
    await writeMetaFile({
      version: 3,
      needsYou: {
        a: [{ type: 'app.was-running', at: 5, how: 'quit' }],
        b: [{ type: 'claude.asks', at: 5 }],
        c: [{ type: 'acme/later/nudge' }],
        d: 'yes',
        e: [
          { type: 'acme/later/nudge', at: 7 },
          { type: 'nonsense', at: 8 },
          { type: 'app.was-running', at: 8, how: 'sometime' },
          { type: 'pr.merged', at: 8 },
        ],
        f: [{ type: 'pr.checks-failed', at: 9, pr: 'acme/app#7' }],
      },
    });
    expect(await getNeedsYou()).toEqual({ a: [{ type: 'app.was-running', at: 5, how: 'quit' }], e: [{ type: 'acme/later/nudge', at: 7 }], f: [{ type: 'pr.checks-failed', at: 9, link: { kind: 'pr', key: 'github.com/acme/app#7' } }] });
  });

  // The reminder of a day coming was the app's own type before set aside was a plugin the app ships (decision 0394).
  it("read the app's reminder an older file holds as the set-aside plugin's, standing and in the history", async () => {
    await writeMetaFile({ version: 3, needsYou: { a: [{ type: 'app.reminder', at: 7 }] }, needsYouHistory: { a: [{ type: 'app.reminder', at: 1, settled: 2, by: 'cleared' }] } });
    expect(await getNeedsYou()).toEqual({ a: [{ type: 'claude-ui/set-aside/reminder', at: 7 }] });
    expect(await getNeedsYouHistory()).toEqual({ a: [{ type: 'claude-ui/set-aside/reminder', at: 1, settled: 2, by: 'cleared' }] });
  });

  // Before reasons had types (decided 2026-11-06): how the app closed was the reason itself, the reminder the set-aside plugin's now, and a PR's changes one reason holding them all.
  it('read the form from before reasons had types, a PR reason as a reason per change, and drop one this build cannot read', async () => {
    await writeMetaFile({
      version: 3,
      needsYou: {
        a: [{ reason: 'ended', at: 1 }, { reason: 'reminder', at: 2 }, { reason: 'pr', at: 5, pr: 'acme/app#7', changes: ['checks failed', 'approved'] }],
        b: [{ reason: 'pr', at: 5, changes: ['merged'] }],
        c: [{ reason: 'pr', at: 5, pr: 'acme/app#7', changes: ['merged', 'nonsense'] }],
        d: [{ reason: 'pr', at: 5, pr: 'acme/app#7', changes: [] }],
        e: [{ reason: 'nonsense', at: 5 }, { reason: 'ended' }],
      },
    });
    expect(await getNeedsYou()).toEqual({
      a: [
        { type: 'app.was-running', at: 1, how: 'ended' },
        { type: 'claude-ui/set-aside/reminder', at: 2 },
        { type: 'pr.checks-failed', at: 5, link: { kind: 'pr', key: 'github.com/acme/app#7' } },
        { type: 'pr.approved', at: 5, link: { kind: 'pr', key: 'github.com/acme/app#7' } },
      ],
    });
  });

  // Before reasons named any kind's link, a PR's reason named its PR, `pr`.
  it('read a PR reason naming its PR as the form before reasons named a link wrote it, and a link of any kind as now', async () => {
    await writeMetaFile({
      version: 3,
      needsYou: {
        a: [{ type: 'pr.merged', at: 5, pr: 'Acme/App#7' }],
        b: [{ type: 'pr.merged', at: 6, link: { kind: 'ticket', key: 'T-1' } }],
        c: [{ type: 'pr.merged', at: 7, link: { kind: 'ticket' } }],
        d: [{ type: 'ticket.blocked', at: 8, link: { kind: 'ticket', key: 'T-2' } }],
        e: [{ type: 'ticket.blocked', at: 9, pr: 'T-3' }],
      },
    });
    expect(await getNeedsYou()).toEqual({
      a: [{ type: 'pr.merged', at: 5, link: { kind: 'pr', key: 'github.com/acme/app#7' } }],
      b: [{ type: 'pr.merged', at: 6, link: { kind: 'ticket', key: 'T-1' } }],
      d: [{ type: 'ticket.blocked', at: 8, link: { kind: 'ticket', key: 'T-2' } }],
    });
  });

  // A plugin's own type, which its code marks, has no link and is named by its full name (decision 0391).
  it("keep a plugin's own reason without a link, settle it as the plugin, and read that back from its history", async () => {
    await writeMetaFile({ version: 3, needsYou: { a: [{ type: 'acme/later/nudge', at: 3 }], b: [{ type: 'nudge', at: 3 }] } });
    expect(await getNeedsYou()).toEqual({ a: [{ type: 'acme/later/nudge', at: 3 }] });
    await settleNeedsYouOf(['a'], 'acme/later/nudge', 'acme/later');
    expect(await getNeedsYou()).toEqual({});
    expect((await getNeedsYouHistory()).a).toEqual([{ type: 'acme/later/nudge', at: 3, settled: expect.any(Number) as number, by: 'acme/later' }]);
  });

  // A file from before a session kept every reason holds one reason per session.
  it('read a single reason, as an older file holds it, as a list of one', async () => {
    await writeMetaFile({ version: 3, needsYou: { a: { reason: 'quit', at: 5 }, b: { reason: 'nonsense', at: 5 } } });
    expect(await getNeedsYou()).toEqual({ a: [{ type: 'app.was-running', at: 5, how: 'quit' }] });
  });

  it('keep what settled each reason, by what and when, in the same write that takes it off, and put back by Undo leave none', async () => {
    const quit = { type: 'app.was-running' as const, at: 1, how: 'quit' as const };
    await markNeedsYou(['a', 'b'], [quit]);
    await markNeedsYou(['a'], [{ type: 'app.was-running', at: 2, how: 'ended' }]);
    await clearNeedsYou('a', 'prompt');
    await finish(['b']);
    const history = await getNeedsYouHistory();
    expect(history).toEqual({
      a: [
        { type: 'app.was-running', at: 2, how: 'ended', settled: expect.any(Number), by: 'prompt' },
        { ...quit, settled: expect.any(Number), by: 'replaced' },
      ],
      b: [{ ...quit, settled: expect.any(Number), by: 'finished' }],
    });
    await restoreNeedsYou('b', [quit]);
    expect(await getNeedsYou()).toEqual({ b: [quit] });
    expect(Object.keys(await getNeedsYouHistory())).toEqual(['a']);
    await purgeSession('a');
    expect(await getNeedsYouHistory()).toEqual({});
  });

  it('read a history entry only with a reason, the moment it was settled and what settled it, and keep the newest twenty', async () => {
    const entry = (at: number, more: object = {}) => ({ type: 'acme/later/nudge', at, settled: at, by: 'cleared', ...more });
    await writeMetaFile({
      version: 3,
      needsYouHistory: { a: [entry(1), entry(2, { by: 'nonsense' }), entry(3, { settled: 'then' }), entry(4, { type: 'nonsense' }), entry(5, { by: 'resolved' })], b: 'yes', c: Array.from({ length: 25 }, (_, i) => entry(i)) },
    });
    const history = await getNeedsYouHistory();
    expect(history.a).toEqual([
      { type: 'acme/later/nudge', at: 1, settled: 1, by: 'cleared' },
      { type: 'acme/later/nudge', at: 5, settled: 5, by: 'resolved' },
    ]);
    expect(Object.keys(history).sort()).toEqual(['a', 'c']);
    expect(history.c).toHaveLength(20);
  });

  // A key a build does not know goes through `extra` untouched, which is how a build from before the history keeps it, so going back a build and forward again loses none of it.
  it('stay in the file through a write, and so does a key the build does not know', async () => {
    const raw = { version: 3, needsYouHistory: { a: [{ type: 'acme/later/nudge', at: 1, settled: 2, by: 'cleared' }] }, someLaterKey: { x: 1 } };
    await writeMetaFile(raw);
    await finish(['z']);
    const written = JSON.parse(await fs.readFile(path.join(metaDir(), 'meta.json'), 'utf8'));
    expect(written.needsYouHistory).toEqual(raw.needsYouHistory);
    expect(written.someLaterKey).toEqual({ x: 1 });
  });

  it('are written as they are read, each reason and each settled one with nothing beside it', async () => {
    const reasons = [
      { type: 'app.was-running' as const, at: 1, how: 'unknown' as const },
      { type: 'acme/later/nudge' as const, at: 2 },
      { type: 'pr.checks-failed' as const, at: 3, link: { kind: 'pr', key: 'github.com/acme/app#7' } },
    ];
    await markNeedsYou(['a', 'b'], reasons);
    await clearNeedsYou('b', 'cleared');
    const written = JSON.parse(await fs.readFile(path.join(metaDir(), 'meta.json'), 'utf8'));
    expect(written.needsYou).toEqual({ a: reasons });
    expect(written.needsYouHistory.b).toEqual(reasons.map((reason) => ({ ...reason, settled: expect.any(Number), by: 'cleared' })));
  });
});
