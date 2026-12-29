import type { AppAsk, AppAsks } from './main-protocol';

/** What answers each ask of a plugin's main code, handed arguments that are checked. */
export type AppAnswers = { [M in keyof AppAsks]: (...args: Parameters<AppAsks[M]>) => ReturnType<AppAsks[M]> | Promise<ReturnType<AppAsks[M]>> };

/** Answer `ask`, from `plugin`'s main code, by `answers`, its arguments checked first, since they come from a plugin's code; an ask of no known name is refused. */
export async function answerAskBy(answers: AppAnswers, plugin: string, { method, args }: Pick<AppAsk, 'method' | 'args'>): Promise<unknown> {
  const [repoRoot, branch, ref] = Array.isArray(args) ? args : [];
  switch (method) {
    case 'bases.kept':
      return answers[method](text(repoRoot, 'repoRoot'));
    case 'bases.keep':
      return answers[method](text(repoRoot, 'repoRoot'), textOrNull(branch, 'branch'), textOrNull(ref, 'ref'));
    default:
      throw new Error(`${plugin} asked the app for ${String(method)}, which it does not answer`);
  }
}

function text(value: unknown, name: string): string {
  if (typeof value !== 'string' || value === '') throw new Error(`${name} is not a path`);
  return value;
}

function textOrNull(value: unknown, name: string): string | null {
  if (value !== null && typeof value !== 'string') throw new Error(`${name} is neither text nor null`);
  return value;
}
