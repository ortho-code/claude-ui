import { describe, expect, it } from 'vitest';
import { buildProgram, orHelp } from '../../../../src/main/command/program';
import type { CommandRequest } from '../../../../src/shared/command';

/** What typing `words` after `claude-ui` asks the app. */
async function asked(...words: string[]): Promise<CommandRequest[]> {
  const heard: CommandRequest[] = [];
  const program = buildProgram((request) => {
    heard.push(request);
    return Promise.resolve();
  });
  await program.parseAsync(orHelp(words), { from: 'user' });
  return heard;
}

describe('the claude-ui command', () => {
  it('asks the app for each thing plugin can do', async () => {
    expect(await asked('plugin', 'list')).toEqual([{ act: 'list', plugin: null }]);
    for (const act of ['status', 'reload', 'on', 'off'] as const) expect(await asked('plugin', act, 'acme/draft')).toEqual([{ act, plugin: 'acme/draft' }]);
  });

  it('shows help where only the command or a group is typed', () => {
    expect(orHelp([])).toEqual(['--help']);
    expect(orHelp(['plugin'])).toEqual(['plugin', '--help']);
    expect(orHelp(['plugin', 'list'])).toEqual(['plugin', 'list']);
  });
});
