import { answerAll, tieToHost, type HostApi } from '@ortho-code/claude-ui-plugin-kit/main';
import { NO_TRANSCRIPT, readCopy, readHistory } from '@ortho-code/claude-ui-plugin-kit/main/experimental';
import type { HistoryMainCalls } from './calls';
import { pinsFile, toggled } from './main/pins';

/**
 * THE HISTORY'S MAIN CODE: a session's requests and claude's replies read from its transcript, or an older copy of it, with the plugin kit's reads, and the pins it keeps in its data folder.
 */
export function activate(host: HostApi): void {
  tieToHost(host);
  pinsFile.in(host.plugin.data);
  const calls: HistoryMainCalls = {
    history: (transcript, known, generation, copy) => {
      // No transcript yet is a session nothing has been sent in: an empty history, not an error.
      if (!transcript) return Promise.resolve(NO_TRANSCRIPT);
      const from = Number.isInteger(known) && known > 0 ? known : 0;
      const of = Number.isInteger(generation) ? generation : 0;
      return copy === undefined ? readHistory(transcript, from, of) : readCopy(transcript, copy, from, of);
    },
    pins: () => pinsFile.read(),
    togglePin: async (id, pin) => {
      await pinsFile.change((now) => toggled(now, id, pin, Date.now()));
      return pinsFile.read();
    },
  };
  answerAll(host.window, calls);
}
