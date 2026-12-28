import { mkdirSync, promises as fs, readdirSync, statSync, watch } from 'node:fs';
import * as path from 'node:path';
import { ANSWER_MS, answerFile, requestFile, requestId, type CommandAnswer, type CommandRequest } from '../../shared/command';
import { writeFileAtomic } from '../files/atomic';
import { errorText, log } from '../logs/log';

/** When `file` was last written, null for one gone since. */
const writtenAt = (file: string): number | null => statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? null;

/**
 * Take each request the `claude-ui` command leaves in `dir`, and leave what `answer` says of it beside it.
 * One at a time, in the order they were heard of, since two that switch a plugin each write the setting whole.
 * A request is taken away before it is worked on, which is how the command knows somebody heard it.
 * One left there before now is taken too while the command still waits for it, as one typed while the app starts; what is older is of an earlier run and thrown away.
 */
export async function serveCommands(dir: string, answer: (request: CommandRequest) => Promise<CommandAnswer>): Promise<() => void> {
  // The person's alone, since whoever can write here can switch a plugin on.
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const taken = new Set<string>();
  let working: Promise<void> = Promise.resolve();

  const read = async (file: string): Promise<CommandRequest> => {
    const request = JSON.parse(await fs.readFile(file, 'utf8')) as CommandRequest;
    await fs.rm(file, { force: true });
    log('info', 'command', `claude-ui plugin ${request.act}${request.plugin === null ? '' : ` ${request.plugin}`}`);
    return request;
  };
  const take = (id: string): void => {
    if (taken.has(id)) return;
    taken.add(id);
    const asked = read(path.join(dir, requestFile(id)));
    // Said where it is waited for, once those before it are done.
    asked.catch(() => undefined);
    working = working
      .then(async () => {
        const said = await answer(await asked).catch((error: unknown): CommandAnswer => ({ ok: false, lines: [`claude-ui could not do it: ${errorText(error)}`] }));
        await writeFileAtomic(path.join(dir, answerFile(id)), JSON.stringify(said));
      })
      .catch((error: unknown) => {
        // Gone already is a request the command took back itself.
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') log('warn', 'command', `a request could not be read or answered: ${errorText(error)}`);
      });
  };

  // Watched before it is listed, so a request is in the one or the other, and one in both is taken once.
  const watcher = watch(dir, (_event, name) => {
    const id = name === null ? null : requestId(name);
    if (id !== null) take(id);
  });
  const there = readdirSync(dir).map((name) => ({ name, id: requestId(name), at: writtenAt(path.join(dir, name)) }));
  const waitedFor = ({ at }: { at: number | null }): boolean => at !== null && Date.now() - at < ANSWER_MS;
  const [now, old] = [there.filter(waitedFor), there.filter((each) => !waitedFor(each))];
  for (const { id } of now.sort((a, b) => (a.at ?? 0) - (b.at ?? 0))) if (id !== null) take(id);
  for (const { name } of old) await fs.rm(path.join(dir, name), { force: true });
  return () => watcher.close();
}
