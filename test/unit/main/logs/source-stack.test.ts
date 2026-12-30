import { build } from 'esbuild';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sourceStack } from '../../../../src/main/logs/source-stack';

let dir: string;
let file: string;
let stack: string;

beforeAll(async () => {
  // A stack names a file with links resolved, and macOS reaches its temp folder through one.
  dir = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'source stack-')));
  mkdirSync(path.join(dir, 'src/main/deep'), { recursive: true });
  writeFileSync(path.join(dir, 'src/main/deep/thrower.ts'), "interface Gone { a: string }\n\n\nexport function failed(of: Gone): Error {\n  return new Error(of.a);\n}\n");
  writeFileSync(path.join(dir, 'src/main/main.ts'), "import { failed } from './deep/thrower';\nexport const error = failed({ a: 'boom' });\n");
  file = path.join(dir, 'dist/main/main.js');
  await build({ entryPoints: [path.join(dir, 'src/main/main.ts')], bundle: true, platform: 'node', format: 'cjs', sourcemap: true, outfile: file });
  stack = (createRequire(__filename)(file) as { error: Error }).error.stack!;
});

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('sourceStack', () => {
  it('names the source file and line of each place in the built file, and leaves the other lines alone', () => {
    expect(stack).toContain(`${file}:`);
    const named = sourceStack(stack, file).split('\n');
    expect(named[0]).toBe('Error: boom');
    expect(named[1]).toBe('    at failed (src/main/deep/thrower.ts:5:10)');
    expect(named[2]).toContain('(src/main/main.ts:2:22)');
    expect(named.slice(3)).toEqual(stack.split('\n').slice(3));
  });

  it('is the stack as it was where the built file has no map', () => {
    const bare = path.join(dir, 'bare.js');
    expect(sourceStack(`Error: boom\n    at failed (${bare}:3:9)`, bare)).toBe(`Error: boom\n    at failed (${bare}:3:9)`);
  });
});
