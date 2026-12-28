import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { launcherScript } from '../../../../src/main/command/launcher';

/** Write the launcher for `node` into a folder with a space and an apostrophe in its name, and run it. */
function run(node: (dir: string) => string, ...args: string[]): { status: number | null; stdout: string; stderr: string } {
  const dir = mkdtempSync(path.join(tmpdir(), "claude-ui it's here "));
  const cli = path.join(dir, 'cli.js');
  writeFileSync(cli, 'console.log(JSON.stringify({ args: process.argv.slice(2), requests: process.env.CLAUDE_UI_REQUESTS, asNode: process.env.ELECTRON_RUN_AS_NODE })); process.exitCode = 1;');
  const launcher = path.join(dir, 'claude-ui');
  writeFileSync(launcher, launcherScript(node(dir), cli, path.join(dir, 'asked here')));
  chmodSync(launcher, 0o755);
  const { status, stdout, stderr } = spawnSync(launcher, args, { encoding: 'utf8' });
  return { status, stdout: stdout.replaceAll(dir, '<dir>'), stderr };
}

describe('the launcher of the claude-ui command', () => {
  it('hands on what was typed, the folder to ask in and the exit code, whatever is in the paths', () => {
    const node = (dir: string): string => {
      symlinkSync(process.execPath, path.join(dir, 'the node'));
      return path.join(dir, 'the node');
    };
    const { status, stdout } = run(node, 'plugin', 'on', 'acme/a b');
    expect(JSON.parse(stdout)).toEqual({ args: ['plugin', 'on', 'acme/a b'], requests: '<dir>/asked here', asNode: '1' });
    expect(status).toBe(1);
  });

  it('says the app did not answer where the app it would run on is gone', () => {
    expect(run((dir) => path.join(dir, 'gone'), 'plugin', 'list')).toEqual({ status: 3, stdout: '', stderr: 'claude-ui did not answer. Is it running?\n' });
  });
});
