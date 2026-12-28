import { CommanderError, type Command } from 'commander';
import { REQUESTS_VARIABLE } from '../../shared/command';
import { ask } from './ask';
import { buildProgram, orHelp } from './program';

/**
 * WHAT RUNS WHEN `claude-ui` IS TYPED: a process of its own on the app's Node, started by the launcher the app writes (launcher.ts), which asks the running app and prints its answer.
 * It leaves with 0 when that was done, 1 when the app says it was not, 2 for what is no command of its own or has the wrong arguments, and 3 when the app gave no answer.
 */

/** How long the app gets to answer. */
const ANSWER_MS = 10_000;

const NOT_DONE = 1;
const NOT_A_COMMAND = 2;
const NO_ANSWER = 3;

const program = buildProgram(async (request) => {
  const answer = await ask(process.env[REQUESTS_VARIABLE] ?? '', request, ANSWER_MS);
  if (answer === 'unheard' || answer === 'unfinished') {
    console.error(answer === 'unheard' ? 'claude-ui did not answer. Is it running?' : `claude-ui is still working on it after ${ANSWER_MS / 1000} seconds. Ask again in a moment.`);
    process.exitCode = NO_ANSWER;
    return;
  }
  (answer.ok ? console.log : console.error)(answer.lines.join('\n'));
  if (!answer.ok) process.exitCode = NOT_DONE;
});

/** Have commander throw rather than leave, in every command under `command`, so the exit codes are the ones above. */
function throwing(command: Command): void {
  command.exitOverride();
  command.commands.forEach(throwing);
}
throwing(program);

program.parseAsync(orHelp(process.argv.slice(2)), { from: 'user' }).catch((error: unknown) => {
  if (error instanceof CommanderError) process.exitCode = error.exitCode === 0 ? 0 : NOT_A_COMMAND;
  else {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = NO_ANSWER;
  }
});
