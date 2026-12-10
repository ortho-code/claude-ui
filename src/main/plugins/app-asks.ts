import type { AppAsk, AppAsks } from '../../shared/plugins/main-protocol';
import { keepBase, keptBases } from '../sessions/diff-bases';

/** How main answers each ask of a plugin's main code, its arguments checked first, since they come from a plugin's code. */
const answers: { [M in keyof AppAsks]: (args: unknown[]) => Promise<ReturnType<AppAsks[M]>> } = {
  'bases.kept': ([repoRoot]) => keptBases(text(repoRoot, 'repoRoot')),
  'bases.keep': ([repoRoot, branch, ref]) => keepBase(text(repoRoot, 'repoRoot'), textOrNull(branch, 'branch'), textOrNull(ref, 'ref')),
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
