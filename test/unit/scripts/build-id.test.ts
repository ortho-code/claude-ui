import { describe, it, expect, beforeEach } from 'vitest';
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';

const script = path.join(import.meta.dirname, '..', '..', '..', 'scripts', 'build-id.mjs');

/** An output folder as the build leaves it: a file in each folder of the main code, one nested, and the window's bundle. */
let dist = '';

const files: Record<string, string> = {
  'main/main.js': 'main',
  'main/sessions/sessions.js': 'sessions',
  'preload/preload.js': 'preload',
  'shared/shared.js': 'shared',
  'kinds/index.js': 'kinds',
  'renderer/renderer.js': 'renderer',
};

async function write(file: string, text: string): Promise<void> {
  await fs.mkdir(path.dirname(path.join(dist, file)), { recursive: true });
  await fs.writeFile(path.join(dist, file), text);
}

/** The id a run of the script writes. */
async function build(): Promise<string> {
  execFileSync(process.execPath, [script, dist]);
  return fs.readFile(path.join(dist, 'main', 'build-id.txt'), 'utf8');
}

beforeEach(async () => {
  dist = await fs.mkdtemp(path.join(tmpdir(), 'claude-ui-dist-'));
  for (const [file, text] of Object.entries(files)) await write(file, text);
});

describe('the build id', () => {
  it('is written beside the main code', async () => {
    expect(await build()).toMatch(/^[0-9a-f]{64}$/);
  });

  it('is the same for the same code, the id written before it included', async () => {
    expect(await build()).toBe(await build());
  });

  it.each(['main/sessions/sessions.js', 'preload/preload.js', 'shared/shared.js', 'kinds/index.js'])('changes when %s changes', async (file) => {
    const before = await build();
    await write(file, 'changed');
    expect(await build()).not.toBe(before);
  });

  it('changes when a file of the main code is renamed', async () => {
    const before = await build();
    await fs.rename(path.join(dist, 'main', 'main.js'), path.join(dist, 'main', 'other.js'));
    expect(await build()).not.toBe(before);
  });

  it('stays when only the window code changes', async () => {
    const before = await build();
    await write('renderer/renderer.js', 'changed');
    expect(await build()).toBe(before);
  });
});
