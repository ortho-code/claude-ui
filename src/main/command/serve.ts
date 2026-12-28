import { mkdirSync, promises as fs, watch } from 'node:fs';
import * as path from 'node:path';
import { answerFile, requestId, type CommandAnswer, type CommandRequest } from '../../shared/command';
import { writeFileAtomic } from '../files/atomic';
import { errorText, log } from '../logs/log';

/**
 * Take each request the `claude-ui` command leaves in `dir`, from now on, and leave what `answer` says of it beside it.
 * One at a time, in the order they came, since two that switch a plugin each write the setting whole.
 * A request is taken away before it is worked on, which is how the command knows somebody heard it; what an earlier run left there is thrown away.
 */
export async function serveCommands(dir: string, answer: (request: CommandRequest) => Promise<CommandAnswer>): Promise<() => void> {
  // The person's alone, since whoever can write here can switch a plugin on.
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  for (const file of await fs.readdir(dir)) await fs.rm(path.join(dir, file), { force: true });
  const taken = new Set<string>();
  let working: Promise<void> = Promise.resolve();

  const take = async (id: string, file: string): Promise<void> => {
    const request = JSON.parse(await fs.readFile(file, 'utf8')) as CommandRequest;
    if (taken.has(id)) return;
    taken.add(id);
    await fs.rm(file, { force: true });
    log('info', 'command', `claude-ui plugin ${request.act}${request.plugin === null ? '' : ` ${request.plugin}`}`);
    const done = working.then(async () => {
      const said = await answer(request).catch((error: unknown): CommandAnswer => ({ ok: false, lines: [`claude-ui could not do it: ${errorText(error)}`] }));
      await writeFileAtomic(path.join(dir, answerFile(id)), JSON.stringify(said));
    });
    working = done.catch(() => undefined);
    await done;
  };

  const watcher = watch(dir, (_event, name) => {
    const id = name === null ? null : requestId(name);
    if (id === null || taken.has(id)) return;
    // Gone already is its own removal seen by the watch.
    take(id, path.join(dir, name!)).catch((error: unknown) => {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') log('warn', 'command', `a request could not be read or answered: ${errorText(error)}`);
    });
  });
  return () => watcher.close();
}
