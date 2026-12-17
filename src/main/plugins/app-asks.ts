import type { AppAsk, AppAsks } from '../../shared/plugins/main-protocol';
import { keepBase, keptBases } from '../sessions/diff-bases';
import { readCheckoutsAgain } from '../checkouts/checkouts';

/** How main answers each ask of a plugin's main code, its arguments checked first, since they come from a plugin's code. */
const answers: { [M in keyof AppAsks]: (args: unknown[]) => Promise<ReturnType<AppAsks[M]>> } = {
  'bases.kept': ([repoRoot]) => keptBases(text(repoRoot, 'repoRoot')),
  // A base kept changes what a read of the project's checkouts answers while no working tree changed, so every followed checkout is read again once it is kept.
  'bases.keep': async ([repoRoot, branch, ref]) => {
    await keepBase(text(repoRoot, 'repoRoot'), textOrNull(branch, 'branch'), textOrNull(ref, 'ref'));
    void readCheckoutsAgain();
  },
};

/** Answer `ask`, from `plugin`'s main code; an ask main does not know is refused. */
export async function answerAsk(plugin: string, ask: Pick<AppAsk, 'method' | 'args'>): Promise<unknown> {
  if (!Object.hasOwn(answers, ask.method)) throw new Error(`${plugin} asked the app for ${ask.method}, which it does not answer`);
  return answers[ask.method](Array.isArray(ask.args) ? ask.args : []);
}

function text(value: unknown, name: string): string {
  if (typeof value !== 'string' || value === '') throw new Error(`${name} is not a path`);
  return value;
}

function textOrNull(value: unknown, name: string): string | null {
  if (value !== null && typeof value !== 'string') throw new Error(`${name} is neither text nor null`);
  return value;
}
