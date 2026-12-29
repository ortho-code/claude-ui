import { answerAskBy, type AppAnswers } from '../../shared/plugins/app-asks';
import type { AppAsk } from '../../shared/plugins/main-protocol';
import { keepBase, keptBases } from '../sessions/diff-bases';
import { readCheckoutsAgain } from '../checkouts/checkouts';

/** How main answers each ask of a plugin's main code. */
const answers: AppAnswers = {
  'bases.kept': (repoRoot) => keptBases(repoRoot),
  // A base kept changes what a read of the project's checkouts answers while no working tree changed, so every followed checkout is read again once it is kept.
  'bases.keep': async (repoRoot, branch, ref) => {
    await keepBase(repoRoot, branch, ref);
    void readCheckoutsAgain();
  },
};

/** Answer `ask`, from `plugin`'s main code; an ask main does not know is refused. */
export const answerAsk = (plugin: string, ask: Pick<AppAsk, 'method' | 'args'>): Promise<unknown> => answerAskBy(answers, plugin, ask);
