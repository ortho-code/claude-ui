import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Command } from 'commander';
import { describe, expect, it } from 'vitest';
import { buildProgram } from '../../src/main/command/program';
import { root } from './tracked';

/** Every command that does something, as it is typed, its arguments with it. */
function typed(command: Command, before = ''): string[] {
  const words = `${before}${command.name()}`;
  if (command.commands.length > 0) return command.commands.flatMap((under) => typed(under, `${words} `));
  return [[words, ...command.registeredArguments.map((argument) => `<${argument.name()}>`)].join(' ')];
}

describe('docs/commands.md', () => {
  it('names every command of claude-ui in its table, and none there is not', () => {
    const named = [...readFileSync(join(root, 'docs', 'commands.md'), 'utf8').matchAll(/^\| `(claude-ui [^`]+)` \|/gm)].map(([, words]) => words);
    expect(named).toEqual(typed(buildProgram(() => Promise.resolve())));
  });
});
