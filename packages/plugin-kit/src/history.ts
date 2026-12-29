// A session's requests and claude's replies, as a read of its transcript gives them.

/**
 * One request in a session and what claude sent back, read from the session's transcript.
 * Only the LAST exchange of a session ever changes, and only by growing: claude's reply to it is still being written.
 * The one exception is a rewind, which marks the requests it went back past.
 */
export interface Exchange {
  /** The request record's uuid: what a pin keys on, and the same in both transcripts of a fork. */
  id: string;
  /** When the request was sent, as the transcript records it (ISO). */
  time: string;
  /** What was asked, as it was typed; a slash command as its command line ("/review https://…"). */
  request: string;
  /** Typed at the prompt, a slash command claude answered, or sent while claude was still working on something else. */
  kind: 'typed' | 'command' | 'busy';
  /**
   * The next request replaced this one: it has the same parent in the transcript's tree, which is what stopping claude and sending again, or editing and resending, leaves behind.
   * Shown, dimmed, rather than hidden, so a stopped attempt's partial reply and any pin on it stay.
   */
  replaced: boolean;
  /**
   * Gone back past with claude's rewind: a later request carries on from before this one, and every request in between followed on from it, so claude's conversation no longer has any of them.
   * Shown, dimmed, as a request sent again is, and for the same reasons.
   */
  rewound: boolean;
  /** Claude's reply, piece by piece in the order it was written: its messages, the tool calls between them, and subagents' reports, where each came back. */
  parts: ReplyPart[];
}

/**
 * One piece of a reply: a message from claude (markdown), a tool call — the tool's name and, on one line, the input that says what it acted on (empty when none does), with `file` the absolute path of the one file it reads or changes, null for a call that names none — or a subagent's report.
 * A message carries an id, its assistant record's uuid and its place among that record's messages, which is what a pin on it keys on and which a fork copies too.
 * A report is the subagent's markdown cut from the frame Claude Code hands it back in, with the agent's name, null where the transcript gives none.
 */
export type ReplyPart = { kind: 'text'; id: string; time: string; text: string } | { kind: 'tool'; name: string; detail: string; file: string | null } | { kind: 'report'; agent: string | null; text: string };

/**
 * What a history read hands back: the exchanges from `from` on, which replace whatever the caller held from that index.
 * A `generation` other than the one the caller passed means the transcript was read again from the start (it shrank), so nothing the caller held is still good.
 */
export interface HistorySlice {
  generation: number;
  from: number;
  exchanges: Exchange[];
  total: number;
  /** For a read of a superseded copy: the ids of its requests the session's current transcript lacks, all of them on every read. */
  notInCurrent?: string[];
}
