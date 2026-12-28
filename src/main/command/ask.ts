import { randomUUID } from 'node:crypto';
import { existsSync, promises as fs } from 'node:fs';
import * as path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { answerFile, requestFile, type CommandAnswer, type CommandRequest } from '../../shared/command';
import { writeFileAtomic } from '../files/atomic';

/** How often it looks for the answer. */
const LOOK_MS = 50;

/**
 * Leave `request` in `dir` for the app and wait up to `forMs` for its answer.
 * Answers `unheard` where nobody took the request, which is taken back so no later start of the app does, and `unfinished` where the app took it and has not answered.
 */
export async function ask(dir: string, request: CommandRequest, forMs: number): Promise<CommandAnswer | 'unheard' | 'unfinished'> {
  const id = randomUUID();
  const [asked, answered] = [path.join(dir, requestFile(id)), path.join(dir, answerFile(id))];
  await writeFileAtomic(asked, JSON.stringify(request));
  const until = Date.now() + forMs;
  const look = async (): Promise<CommandAnswer | null> => {
    if (!existsSync(answered)) return null;
    const answer = JSON.parse(await fs.readFile(answered, 'utf8')) as CommandAnswer;
    await fs.rm(answered, { force: true });
    return answer;
  };
  while (Date.now() < until) {
    const answer = await look();
    if (answer) return answer;
    await wait(LOOK_MS);
  }
  const unheard = await fs.rm(asked).then(
    () => true,
    () => false,
  );
  // Answered since the last look, maybe.
  return unheard ? 'unheard' : ((await look()) ?? 'unfinished');
}
