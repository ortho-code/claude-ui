import { existsSync, mkdirSync, mkdtempSync, readdirSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ask } from '../../../../src/main/command/ask';
import { serveCommands } from '../../../../src/main/command/serve';
import type { CommandAnswer, CommandRequest } from '../../../../src/shared/command';

// The command's two ends over a real folder: what `claude-ui` leaves there, and the app that takes it.

const LIST: CommandRequest = { act: 'list', plugin: null };

describe('a request of the claude-ui command', () => {
  let dir = '';
  let stop: (() => void) | null = null;

  beforeEach(() => {
    dir = path.join(mkdtempSync(path.join(tmpdir(), 'claude-ui-command-')), 'requests');
  });
  afterEach(() => {
    stop?.();
    stop = null;
  });

  it('reaches the app once, whose answer comes back, and neither file stays', async () => {
    const heard: CommandRequest[] = [];
    stop = await serveCommands(dir, async (request) => {
      heard.push(request);
      return Promise.resolve({ ok: false, lines: ['acme/draft is off.'] });
    });
    const request: CommandRequest = { act: 'reload', plugin: 'acme/draft' };
    expect(await ask(dir, request, 5000)).toEqual({ ok: false, lines: ['acme/draft is off.'] });
    expect(heard).toEqual([request]);
    expect(readdirSync(dir)).toEqual([]);
  });

  it('gets its own answer where two are asked at once', async () => {
    stop = await serveCommands(dir, ({ plugin }) => Promise.resolve({ ok: true, lines: [String(plugin)] }));
    const answers = await Promise.all(['acme/one', 'acme/two'].map((plugin) => ask(dir, { act: 'status', plugin }, 5000)));
    expect(answers).toEqual([
      { ok: true, lines: ['acme/one'] },
      { ok: true, lines: ['acme/two'] },
    ]);
  });

  it('waits for the one before it to be done', async () => {
    let atOnce = 0;
    let most = 0;
    stop = await serveCommands(dir, async () => {
      most = Math.max(most, ++atOnce);
      await new Promise((resolve) => setTimeout(resolve, 100));
      atOnce--;
      return { ok: true, lines: [] };
    });
    await Promise.all([LIST, LIST, LIST].map((request) => ask(dir, request, 5000)));
    expect(most).toBe(1);
  });

  it('typed while the app starts is done once it has', async () => {
    mkdirSync(dir, { recursive: true });
    const asked = ask(dir, { act: 'status', plugin: 'acme/draft' }, 5000);
    await expect.poll(() => readdirSync(dir).some((file) => file.endsWith('.request.json'))).toBe(true);
    stop = await serveCommands(dir, ({ plugin }) => Promise.resolve({ ok: true, lines: [String(plugin)] }));
    expect(await asked).toEqual({ ok: true, lines: ['acme/draft'] });
  });

  it('is answered with what went wrong where the app fails at it', async () => {
    stop = await serveCommands(dir, () => Promise.reject(new Error('the disk is full')));
    expect(await ask(dir, LIST, 5000)).toEqual({ ok: false, lines: ['claude-ui could not do it: the disk is full'] });
  });

  it('is unheard and taken back where no app takes it', async () => {
    (await serveCommands(dir, () => Promise.resolve({ ok: true, lines: [] })))();
    expect(await ask(dir, LIST, 100)).toBe('unheard');
    expect(readdirSync(dir)).toEqual([]);
  });

  it('is unfinished where the app took it and has not answered yet', async () => {
    let finish: (answer: CommandAnswer) => void = () => undefined;
    stop = await serveCommands(dir, () => new Promise((resolve) => (finish = resolve)));
    expect(await ask(dir, LIST, 500)).toBe('unfinished');
    finish({ ok: true, lines: [] });
  });

  it('left by an earlier run is thrown away as the app starts, from a folder only its owner can open', async () => {
    (await serveCommands(dir, () => Promise.resolve({ ok: true, lines: [] })))();
    const old = path.join(dir, 'old.request.json');
    writeFileSync(old, JSON.stringify(LIST));
    // Longer ago than a command waits for its answer.
    const before = new Date(Date.now() - 11_000);
    utimesSync(old, before, before);
    const heard: CommandRequest[] = [];
    stop = await serveCommands(dir, (request) => {
      heard.push(request);
      return Promise.resolve({ ok: true, lines: [] });
    });
    expect(existsSync(old)).toBe(false);
    await ask(dir, { act: 'status', plugin: 'acme/draft' }, 5000);
    expect(heard).toEqual([{ act: 'status', plugin: 'acme/draft' }]);
    expect(statSync(dir).mode & 0o777).toBe(0o700);
  });
});
