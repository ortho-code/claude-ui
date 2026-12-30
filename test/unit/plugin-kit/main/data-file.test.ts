import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { DataFile } from '@ortho-code/claude-ui-plugin-kit/main';

/** A count kept in `count.json`, 0 where it holds no number. */
const counter = (): DataFile<number> => new DataFile<number>('count.json', (raw) => (typeof raw === 'number' ? raw : 0), 'acme');
const made: string[] = [];
const folder = (): string => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'claude-ui-plugin-'));
  made.push(dir);
  return dir;
};
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("a file of a plugin's own", () => {
  it('reads and writes nothing before it is given its folder', () => {
    expect(() => counter().read()).toThrow('count.json has no folder yet');
    expect(() => counter().change((now) => now + 1)).toThrow('count.json has no folder yet');
  });

  it('reads as its default while not there, and as what it last wrote once written', async () => {
    const dir = folder();
    const file = counter();
    file.in(dir);
    expect(await file.read()).toBe(0);
    await file.change((now) => now + 2);
    expect(await file.read()).toBe(2);
    expect(JSON.parse(readFileSync(path.join(dir, 'count.json'), 'utf8'))).toBe(2);
  });

  it('reads as its default when it does not parse', async () => {
    const dir = folder();
    writeFileSync(path.join(dir, 'count.json'), '{ not json');
    const file = counter();
    file.in(dir);
    expect(await file.read()).toBe(0);
  });
});
