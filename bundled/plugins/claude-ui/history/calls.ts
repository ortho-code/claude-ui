import type { HistorySlice } from '@ortho-code/claude-ui-plugin-kit/main';

/**
 * A request or one of claude's messages, pinned in the history and kept in the history's `pins.json` under its id (`Exchange.id`, or a message's `id`).
 * Keyed by what was pinned rather than by the session, so it outlives the session's process and shows in both sessions of a fork; it carries enough to be listed without opening its transcript.
 */
export interface HistoryPin {
  kind: 'request' | 'reply';
  /** The session it was pinned in. */
  session: string;
  /** Its opening text, cut to a few hundred characters when it is pinned. */
  text: string;
  /** When it was written (ISO), as its transcript records it. */
  time: string;
  /** When it was pinned (epoch ms). */
  pinnedAt: number;
}

/** What the history's main code answers its window code, by the name of each call. */
export interface HistoryMainCalls {
  /**
   * The history of the transcript at `transcript`, or of its older copy `copy`, for a caller holding `known` exchanges of `generation`: the first read reads the whole file, later ones only what was appended (the kit's `readHistory`).
   * A session claude has not written yet, `transcript` empty, has an empty history.
   */
  history(transcript: string, known: number, generation: number, copy?: string): Promise<HistorySlice>;
  /** Every request and message pinned, by its id. */
  pins(): Promise<Record<string, HistoryPin>>;
  /** Pin request or message `id` with what a list of pins shows of it, or unpin it where it is pinned; answers every pin after the change. */
  togglePin(id: string, pin: Pick<HistoryPin, 'kind' | 'session' | 'text' | 'time'>): Promise<Record<string, HistoryPin>>;
}
