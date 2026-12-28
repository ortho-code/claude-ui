import type { PluginAsk, PluginAskAnswer } from '../../../shared/command';
import { loadAgain, loadedOrWhy } from './loader';
import { problemsByPlugin } from './problems';

/** Answer what main asks of the plugins' window code for the `claude-ui` command. */
export function answerPluginAsks(): void {
  window.claudeUi.onPluginAsk((ask) => {
    void answer(ask).then((said) => window.claudeUi.answerPluginAsk(ask.id, said));
  });
}

async function answer({ name, load }: PluginAsk): Promise<PluginAskAnswer> {
  const loading = name === null || load === null ? Promise.resolve(null) : load === 'afresh' ? loadAgain(name) : loadedOrWhy(name);
  const problem = await loading.catch((error: unknown) => String(error));
  return { problem, problems: problemsByPlugin() };
}
