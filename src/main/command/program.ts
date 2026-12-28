import { Command } from 'commander';
import type { CommandRequest, PluginAct } from '../../shared/command';

/** What `claude-ui plugin` does with one plugin, each act with what its help says. */
const ON_ONE: readonly (readonly [Exclude<PluginAct, 'list'>, string])[] = [
  ['status', 'whether it is on, and what is wrong with it'],
  ['reload', 'load its newest code, as Load again in the app does'],
  ['on', 'switch it on, as settings.json does'],
  ['off', 'switch it off, as settings.json does'],
];

/** The `claude-ui` command and everything under it; `run` does what was asked. */
export function buildProgram(run: (request: CommandRequest) => Promise<void>): Command {
  const program = new Command('claude-ui').description('Ask the running claude-ui to do something.');
  const plugin = program.command('plugin').description('the plugins: list them, load one again, switch one on or off');
  plugin
    .command('list')
    .description('every plugin, and whether it is on')
    .action(() => run({ act: 'list', plugin: null }));
  for (const [act, words] of ON_ONE) {
    plugin
      .command(act)
      .description(words)
      .argument('<plugin>', 'its full name, such as acme/notepad')
      .action((name: string) => run({ act, plugin: name }));
  }
  return program;
}

/** What was typed, a command that only groups others, or none at all, read as an ask for its help. */
export const orHelp = (typed: readonly string[]): string[] => (typed.length === 0 || (typed.length === 1 && typed[0] === 'plugin') ? [...typed, '--help'] : [...typed]);
