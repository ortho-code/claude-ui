import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

describe('the preload as the build makes it', () => {
  it('requires Electron alone, every module of the app it imports built into it, as its sandbox allows', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'preload-'));
    try {
      const out = path.join(dir, 'preload.js');
      execFileSync(process.execPath, ['scripts/build-preload.mjs', out], { cwd: path.resolve(__dirname, '../../..') });
      const required = [...readFileSync(out, 'utf8').matchAll(/\brequire\(["']([^"']+)["']\)/g)].map((match) => match[1]);
      expect(new Set(required)).toEqual(new Set(['electron']));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
