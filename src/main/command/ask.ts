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
 * Answers `unheard` where nobody took the request, which is taken back so no later start of the app does, and `unfinished` where the request is gone without an answer: the app is still at it, or threw it away as it started.
 */
export async function ask(dir: string, request: CommandRequest, forMs: number): Promise<CommandAnswer | 'unheard' | 'unfinished'> {
  const id = randomUUID();
  const [asked, answered] = [path.join(dir, requestFile(id)), path.join(dir, answerFile(id))];
  await writeFileAtomic(asked, JSON.stringify(request));
  const until = Date.now() + forMs;
  while (Date.now() < until) {
    if (existsSync(answered)) {
      const answer = JSON.parse(await fs.readFile(answered, 'utf8')) as CommandAnswer;
      await fs.rm(answered, { force: true });
      return answer;
    }
    await wait(LOOK_MS);
  }
  return fs.rm(asked).then(
    () => 'unheard' as const,
    () => 'unfinished' as const,
  );
}
