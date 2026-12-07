/** A task claude has scheduled for a session, a `/loop` wakeup or a cron not made durable, as its last `Stop` listed it in `session_crons`: what it will run, and whether it runs again after. */
export interface ScheduledTask {
  /** The prompt it runs, as claude reports it, which cuts a long one short. */
  prompt: string;
  /** Whether it fires again after it has run; never for a `/loop` wakeup, each of which is one-shot. */
  recurring: boolean;
  /**
   * For a cron (`CronCreate`, which `/loop 10m` used too in the runs measured), its schedule in claude's own words, such as "Every 10 minutes", from the result of the call that made it in the session's transcript; null for anything else, which is a `/loop` wakeup.
   * The `Stop` list cannot tell the two apart, and a stop does not end them alike: a cron comes back when the session is resumed, a wakeup did not.
   */
  cron: string | null;
}

/**
 * How the app last closed, as its log says: it quit, it ended without quitting (a crash, a kill, a shutdown, all alike from in here), or the log cannot say, as for a macOS window opened again from the Dock, where the app never closed.
 * Why a session that was running then needs you.
 */
export type ClosedHow = 'quit' | 'ended' | 'unknown';

/** The needs-you types of a PR's change (bundled/needs-you/): something that needs you appearing in its status, or a closed PR opened again (`pr.reopened`). */
export type PrNeedsYouType = 'pr.checks-failed' | 'pr.conflict' | 'pr.changes-requested' | 'pr.approved' | 'pr.reopened' | 'pr.new-commits' | 'pr.review-requested' | 'pr.merged' | 'pr.closed';

/** A PR's change in the words the app says it in, "PR #7 checks failed", and in which `meta.json` kept it before reasons had types. */
export type PrChange = 'checks failed' | 'merge conflict' | 'changes requested' | 'merged' | 'closed' | 'approved' | 'reopened' | 'new commits since your review' | 'your review asked again';

/**
 * One reason a session needs you, by its type (bundled/needs-you/), and when it was marked (epoch ms); for a reminder, the moment it was due.
 * A session keeps every reason it was marked for, as a list; claude asking and claude ready are types too, but read from its status and never kept here.
 */
export type NeedsYou =
  /** It was running when the app closed, and how the app closed. */
  | { type: 'app.was-running'; at: number; how: ClosedHow }
  /** The moment it was set aside until has come. */
  | { type: 'app.reminder'; at: number }
  /** A link of the session started to match its type's query: which, by its kind and key; several types starting in one look are a reason each, at the same moment. */
  | { type: string; at: number; link: ReasonLink };

/** The link a reason was marked for, by its kind and its key as the session spells it, so a line naming it reads as the session's own links do. */
export interface ReasonLink {
  kind: string;
  key: string;
}

/**
 * What settled a reason: your prompt there, Clear needs you, its tab removed by you or your leaving claude, `/clear` or claude's own `/resume` taking the tab on to another session, a finish, its successor coming (the next close of the app, the same PR's next change), its type switched off, GitHub taking back the state it was marked for, or, for a reminder an earlier set-aside mark left, setting the session aside again.
 * A delete settles nothing: the session's history goes with it.
 */
export type SettledBy = 'prompt' | 'cleared' | 'closed' | 'moved' | 'finished' | 'replaced' | 'off' | 'resolved' | 'set-aside';

/** A reason as it stood, with when it was settled (epoch ms) and by what: one entry of a session's needs-you history. */
export type SettledNeedsYou = NeedsYou & { settled: number; by: SettledBy };

/** What GitHub was last seen to say of each PR, by its key (`prKey`): what a change is told from. */
export type PrSeen = Record<string, PrStatus>;

/** A session set aside: the moment it comes back as needing you (epoch ms), or null for whenever, and when it was marked (epoch ms). */
export interface SetAside {
  due: number | null;
  at: number;
}

export interface SessionSummary {
  /** Session id, taken from the .jsonl filename. */
  id: string;
  /** First user/assistant message uuid; identifies the conversation (branches share it). */
  conversationId: string;
  /** Absolute working directory the session ran in. */
  cwd: string;
  /** Main repo root the session groups under (the cwd itself when not in a git repo). */
  repoRoot: string;
  /** Whether repoRoot is a git repo (so the project can host worktree sessions). */
  isRepo: boolean;
  /** Worktree name when the session's transcript last puts it in a linked git worktree; empty otherwise. */
  worktree: string;
  /**
   * Worktree name when the session ran in a linked git worktree and has since left it; empty otherwise, and always empty while `worktree` is set.
   * Only a worktree Claude Code recorded the session entering counts: a Bash `cd` into one moves the cwd its records carry, and nothing else.
   * Named as `worktree` is, so a removed tree goes unnamed unless it sat under `.claude/worktrees/`.
   */
  leftWorktree: string;
  /**
   * Whether the session left `leftWorktree` mid-session, by claude's ExitWorktree tool, rather than by being closed there; false when it has left none.
   * Claude Code moves a session out of its worktree on its way out too, writing the same records, so only the tool's call beside the exit tells the two apart.
   */
  movedOutOfWorktree: boolean;
  /**
   * The root of the checkout, the main one or a linked worktree of the session's repo, holding the newest file claude changed with a file tool, a file git ignores passed over, when that is not the checkout `cwd` is in; empty otherwise.
   * It is where a panel without a folder of its own runs, so a panel follows a session into a worktree it works in by path or by a Bash `cd`, which moves nothing else here.
   * Empty too when no such change has been made since the session last entered or left a worktree, or when the newest one is in a worktree it can tell is gone, a listed one whose folder was removed or a `<repo>/.claude/worktrees/<name>` folder git no longer lists: then it does not fall back to an older checkout.
   * The checkout is chosen when the transcript is read, and whether its folder is still there is asked per listing, since a checkout can be removed without the transcript changing.
   */
  workCwd: string;
  /**
   * The checkouts of its repo the session worked in, as its worktree mark lists them: each it changed a file in, a file git ignores passed over, newest change first, and the worktree its mark names, where it runs or that it left, which has no time when the session changed nothing there.
   * Empty when that would be only the worktree the mark names, or for a session without a mark only the checkout it runs in, or nothing, so a list is something the mark does not already say.
   * Only a change counts, as for `workCwd`: a worktree a Bash `cd` only looked into is not listed.
   */
  checkouts: SessionCheckout[];
  /** The name Claude gave the session, its custom title or else its generated one, empty when it has none. */
  title: string;
  /**
   * The first prompt sent to the model, a slash command as its command line without the slash, cut to 200 characters: the name of a session without a title, and searched.
   * Empty while there is none, as in a session `/clear` has just started; a command claude ran itself, such as `/model`, is not a prompt.
   */
  firstMessage: string;
  /** Latest model id an assistant message reported (e.g. claude-opus-4-…); empty when unknown. */
  model: string;
  /**
   * Last activity: the timestamp of the last user/assistant message (falls back to file mtime only when the transcript has no message timestamp).
   * Ignores background/system appends.
   */
  lastActivity: string;
  /**
   * This session belongs to a multi-file family (sessions sharing a conversation, e.g. via --fork-session).
   * Members are SIBLINGS — no parent/child direction is derived, because fork direction is not reliably recoverable from transcript data.
   * Each sibling renders as its own row.
   */
  isSibling: boolean;
  /** The other members of this session's family (empty when not a sibling). */
  siblingIds: string[];
  /** The copies of its transcript another copy of it replaced, which Claude Code keeps for a while, oldest first; empty when none. */
  supersededCopies: SupersededCopy[];
  /**
   * The PRs the session's transcript links, from Claude Code's `pr-link` records and the reviews and comments claude posted with a `gh` command naming the PR's repository, each once whatever its repository's capitals, in the order first linked; empty when none.
   * A link says the session worked on the PR, not who opened it.
   */
  prs: SessionPr[];
  /** The files the session's links open, or show their page from in the Editor, that were no longer files on disk when the list was last read; empty when none. */
  goneFiles: string[];
  /**
   * The PRs the session created, by a `gh pr create` naming the repository and the branch, with or without `--web`, each once, the latest command for it kept; empty when none.
   * The command's output cannot be relied on to name the PR, so the window asks GitHub for the one made from that branch after it ran and links it as the app's own.
   */
  prCreates: PendingPr[];
  /**
   * The ids a review or comment the session posted through GraphQL names, each once, the latest command for it kept; empty when none.
   * The command names no PR, so the window asks GitHub which PR each id belongs to and links it as the app's own.
   */
  postedNodes: PendingNode[];
  /**
   * The issues or PRs the session posted a comment on by number, each once, the latest command for it kept; empty when none.
   * GitHub numbers issues and PRs from one count, so the window asks it whether each is a PR, and links one that is as the app's own.
   */
  postedNumbers: PendingNumber[];
  /**
   * First user/assistant uuid after each compaction boundary.
   * A fork of a compacted session adopts one of these as its own conversationId, which is how such a fork is linked into the family.
   * Main-process bookkeeping; the renderer doesn't use it.
   */
  postCompactHeads: string[];
  /**
   * Whether `cwd` is still a directory.
   * A session cannot run anywhere else, so false refuses everything that would start one.
   */
  cwdExists: boolean;
  /**
   * Whether `repoRoot` is still a directory.
   * Separate from `cwdExists` on purpose: a removed worktree leaves its repo perfectly fine, and a removed repo takes its worktrees with it.
   */
  repoRootExists: boolean;
}

/** A checkout a session worked in, as its worktree mark lists it (`SessionSummary.checkouts`). */
export interface SessionCheckout {
  /** The checkout's root, the main one's or a linked worktree's. */
  root: string;
  /** When the session last changed a file there, as its record says; empty for the mark's own worktree when it changed nothing there. */
  at: string;
  /** Its folder is not there, or it is a folder under `<repo>/.claude/worktrees/` git no longer lists. */
  gone: boolean;
  /** The worktree the session's mark names: the one it runs in, or the one it left. */
  own: boolean;
}

/** A pull request a session's transcript links. */
export interface SessionPr {
  /** `owner/repo`, as the record spells it. */
  repository: string;
  number: number;
  /** The PR's page. */
  url: string;
}

/** A PR a session created, the PR itself still to find: the repository it is for, the branch it is from, `owner:branch` for a fork's, and when the command ran (ISO), which the PR is made after. */
export interface PendingPr {
  repository: string;
  head: string;
  at: string;
}

/** A review, review thread, review comment or PR that a session posted on through GraphQL, which names it only by its id (`PRR_…`, `PRRT_…`, `PRRC_…`, `PR_…`), and when the command ran (ISO). */
export interface PendingNode {
  node: string;
  at: string;
}

/** An issue or PR a session posted a comment on by number, which does not say which of the two it is, and when the command ran (ISO). */
export interface PendingNumber {
  repository: string;
  number: number;
  at: string;
}

/** A PR the window asks main to find, with the session it is for: one it created, the one a posted id belongs to, or one a comment posted by number may be. */
export type PrToFind = (PendingPr | PendingNode | PendingNumber) & { id: string };

/**
 * What main found of the PRs asked for: each found one, as it was asked for, with the page of the PR now linked to its session; each GitHub said is no PR, a number that is an issue, as it was asked for; and why the asking failed, null when it did not.
 */
export interface PrsFound {
  found: { asked: PrToFind; url: string }[];
  notPrs: PrToFind[];
  problem: string | null;
}

/**
 * Your role on a PR, as GitHub says it for the login `gh` runs as: you wrote it; someone else wrote it and you submitted a review on it or are asked to review it; or someone else wrote it and neither holds.
 */
export type PrRole = 'own' | 'reviewing' | 'other';

/** Who opened a PR: their GitHub login, and the name they set on their profile, null where they set none or are not a person, such as a bot. */
export interface PrAuthor {
  login: string;
  name: string | null;
}

/** What a PR is called and who opened it, each absent where it is not known: GitHub left it out, or the status was kept by a build that did not ask it. */
export interface PrNames {
  title?: string;
  author?: PrAuthor;
}

/**
 * When a PR was opened, and when it settled: merged or closed, as its state says; each absent where it is not known, as with `PrNames`.
 * The app's own names rather than a forge's, so each forge fills them from what it has.
 */
export interface PrDates {
  openedAt?: string;
  settledAt?: string;
}

/**
 * What GitHub says of a PR a session links.
 * A merged or closed PR carries its state, your role, its names and its dates alone, since nothing else about it changes how the app shows it.
 * A field that is null is not known: GitHub left it out, or the status was kept by a build that did not ask it.
 */
export type PrStatus = PrNames &
  PrDates &
  (
  | { state: 'merged' | 'closed'; role: PrRole | null }
  | {
      state: 'open';
      role: PrRole | null;
      draft: boolean;
      /** Its review decision; null when GitHub gives none. */
      review: 'approved' | 'changes-requested' | 'review-required' | null;
      /** The checks and statuses on its last commit, rolled up by GitHub; null for none. */
      checks: 'passed' | 'failed' | 'running' | null;
      /** Whether it conflicts with its base; null while GitHub is still working that out. */
      conflict: boolean | null;
      /** How many reviewers with write access have a latest review that approves. */
      approvals: number | null;
      /** Whether you have a submitted review on it and its head is no longer the commit that review was on; false without such a review. */
      newCommits: boolean | null;
      /** Whether a request for your review stands. */
      reviewAsked: boolean | null;
      /** The ids of the latest reviews that ask for changes, one per reviewer with write access. */
      changesRequested: string[] | null;
    }
  );

/** A PR as GitHub is asked about it. */
export type PrRef = Pick<SessionPr, 'repository' | 'number'>;

/** What main answers when asked about PRs: the last status GitHub gave for each, by its key (`prKey`), and why a request this time got no answer (the first that failed, those after it not made), null when every one answered. */
export interface PrStatusRead {
  statuses: Record<string, PrStatus>;
  problem: string | null;
}

/**
 * One request in a session and what claude sent back, read from the session's transcript (`src/main/sessions/transcript.ts`).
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
 * A request or one of claude's messages, pinned in the history and stored in meta.json under its id (`Exchange.id`, or a message's `id`).
 * Keyed by what was pinned rather than by the session, so it outlives the process and shows in both siblings of a fork; it carries enough to be listed without opening its transcript.
 */
export interface HistoryPin {
  kind: 'request' | 'reply';
  /** The session it was pinned in. */
  session: string;
  /** Its opening text, cut to a few hundred characters when it is pinned (`meta.ts`). */
  text: string;
  /** When it was written (ISO), as its transcript records it. */
  time: string;
  /** When it was pinned (epoch ms). */
  pinnedAt: number;
}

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

/**
 * What the renderer asks for when it opens a terminal, beyond the flags every session gets.
 *
 * The app MINTS the session id (`sessionId`) and hands it to claude, rather than letting claude pick one and then finding out which: a tab therefore knows its own session from the first paint, and every id-keyed thing — the sidebar row, a group, a pin, a note, the status files — lands on the right session immediately.
 * `resumeSessionId` is the opposite direction: a session that already has a transcript.
 * The two meet only in a fork, which resumes the parent and writes a new session under the minted id.
 */
export interface TerminalLaunch {
  /**
   * `--session-id`: the id to create the session under.
   * Omitted when resuming, where the id already exists.
   */
  sessionId?: string;
  /**
   * `--resume`: the session to continue.
   * For a fork this is the PARENT — the new session lands on `sessionId`.
   */
  resumeSessionId?: string;
  /**
   * `--fork-session`: copy the resumed transcript into a new session instead of continuing it.
   * Needs both ids.
   */
  fork?: boolean;
  /** `--name`: the session's display name (claude records it as a custom-title). */
  name?: string;
  /** `-w`: start in a new git worktree — a non-empty string names it, `''` lets claude auto-name, `undefined` means no worktree. */
  worktree?: string;
  /** The session's first prompt, which claude runs as soon as it starts: a slash command such as `/review 35743` runs as one. */
  prompt?: string;
  /**
   * Not a claude flag: an environment marker naming the TAB, echoed back by the status hook.
   * `sessionId` settles which session a terminal starts with; this is what keeps the answer right afterwards, since `/clear` replaces the session with one the app did not name.
   */
  tabToken?: string;
  /**
   * Not a claude flag: resume even while another claude runs the session, which then splits its transcript in two.
   * Without it a resume of a session running elsewhere is refused with `RUNS_ELSEWHERE:` and a `RunningElsewhere`.
   */
  despiteElsewhere?: boolean;
}

/**
 * A copy of a session's transcript that another copy replaced, when that one was moved into its folder: Claude Code renames it rather than deleting it.
 * Claude Code's cleanup deletes it once its cleanup period has passed since `at`.
 */
export interface SupersededCopy {
  /** What names the copy: the digits after `.superseded-` in its file name. */
  stamp: string;
  /** When it was replaced, in ms since the epoch. */
  at: number;
  /** How many of its requests the current transcript lacks. */
  missing: number;
}

/** A claude that runs a session already, as Claude Code's own record of running sessions names it. */
export interface RunningElsewhere {
  /** What started it: claude-ui (another window, or a preview of the app), the Claude desktop app, a script (`claude -p`), or a terminal. */
  where: 'claude-ui' | 'desktop' | 'script' | 'terminal';
  /** The folder it runs in. */
  cwd: string;
  /** When that claude started, in ms since the epoch, which may be before it took this session. */
  since: number;
}

/**
 * A user-defined group of sessions, shown as a sub-section under its project's heading.
 * Groups are app-side only: nothing about them is written to ~/.claude.
 */
export interface SessionGroup {
  id: string;
  name: string;
  /**
   * The project (repoRoot) the group lives in.
   * Null is reserved for a future cross-project group.
   */
  repoRoot: string | null;
}

/** Where an ordering move sends a group or project: the ends, or one step either way. */
export type OrderMove = 'top' | 'up' | 'down' | 'bottom';

/**
 * Every group and who is in one, and every parent and its children.
 * Read and returned whole, so the halves can never disagree: a child is in its parent's group, or in none with it.
 */
export interface GroupState {
  /** The registry, in display order: a new group is prepended, so it lands at the top of its project. */
  groups: SessionGroup[];
  /**
   * Session id -> group id.
   * A session is in at most one group, so this map IS the membership.
   */
  groupOf: Record<string, string>;
  /** Sessions made a parent: the session a piece of work hangs from; none of them is a child. */
  parents: string[];
  /** Child id -> its parent's id. */
  parentOf: Record<string, string>;
}

/**
 * How the sidebar was left: what was searched for, what was filtered, what was folded away, how wide it was and how far down it was scrolled.
 *
 * Stored and restored as ONE object rather than as a key each.
 * These are all answers to the same question — "put the sidebar back the way it was" — and they are written together on a debounce from a single snapshot, so a key each would mean ten round trips and ten chances for half of a view to be restored.
 */
/** What the renderer needs to know about who draws the window's chrome. */
export interface WindowChrome {
  /**
   * True where the window is frameless and the app draws its own title bar.
   * False on macOS, which keeps its traffic lights.
   */
  own: boolean;
  maximized: boolean;
  /**
   * The full window title, for the bar's tooltip.
   * The renderer cannot read it: `setTitle` from the main process does not touch `document.title`.
   */
  title: string;
  version: string;
  /**
   * A run from source rather than the installed app.
   * Worth showing, since the two are otherwise identical down to the data directory.
   */
  dev: boolean;
}

/**
 * Deliberate preferences, kept apart from UiState on purpose: in the config folder, in `settings.json`, which you edit and Settings saves into (shared/config/settings.ts).
 *
 * UiState is where you LEFT the app — which project, which folds, how far down the list.
 * This is what you CHOSE, and the two are separated so that a future "reset settings" cannot throw away your place in the app, and so that clearing your place cannot silently undo a choice.
 */
export interface Settings {
  /**
   * Flags added to every `claude` the app launches, as one line the way you would type it.
   * Stored as text rather than as parsed tokens so the field shows exactly what was entered; it is parsed at launch (and validated before it can be saved).
   */
  launchFlags: string;
  /**
   * What the next launch does with the sessions that were running when the app closed: start them again in their tabs, or bring their tabs back without starting them, both marked as needing you until your next prompt there, or leave their tabs with the other cold ones, unmarked.
   * The other tabs come back without starting whichever it is.
   */
  runningSessionsAtLaunch: RunningAtLaunch;
  /** Whether the app asks GitHub, with `gh`, what it says of the PRs the sessions link, which colours their marks and marks a session as needing you when one changes; off, it asks nothing, every mark keeps the accent and nothing is marked. */
  prStatus: boolean;
  /** Whether finishing a parent asks first, naming the sessions under it that finish with it; a finish from the bar of selecting several asks anyway where it would finish a child that was not ticked. */
  askBeforeFinishingParent: boolean;
  /** What a tab's button does: stop a running session and then close the tab or mark its session finished, close or finish in one press, claude asked to leave first, or no button at all, leaving it to the tab's menu. */
  leaveButton: LeaveButton;
  /** What Undo of a close or a finish does with a tab whose claude that close or finish ended: start claude again in it, or bring it back cold; any other tab comes back cold either way. */
  undoRunning: UndoRunning;
  /** What setting a session aside does to a claude running in a tab of it: asks it to leave and closes the tab, asks it to leave and keeps the tab cold, or leaves it running; a tab without a running claude is left as it is. */
  setAsideRunning: SetAsideRunning;
  /** What a reason that marks a set-aside session after it was set aside does: shows and counts now, or is muted, as the reasons from before are, until the day comes. */
  setAsideNews: SetAsideNews;
  /** The choices for setting a session aside, as written (shared/status/set-aside.ts), offered in the order they would come with Whenever last. */
  setAside: string[];
  /** The time of day a choice without one comes back at, as `"HH:MM"` in 24 hours; Pick a date… starts at it. */
  setAsideTime: string;
  /** The language the app formats times and dates in, as a BCP 47 tag such as `"en-GB"`, or `""` for the system's; a time field follows it from the next launch, the rest at once. */
  locale: string;
  /** Which state a session's dot shows when several hold, the first that holds: every status, `needs-you` for the categories not named, and any category named on its own (shared/status/looks.ts). */
  strength: string[];
  /** How a status, `needs-you`, a category or a type is drawn, by its id, each entry the fields it changes; anything not set is drawn as before (shared/status/looks.ts). */
  looks: Record<string, Look>;
  /** What you change of the needs-you categories and types the app ships, by id, each entry the fields it changes, such as `"enabled": false` (shared/status/needs-you.ts). */
  needsYou: Record<string, NeedsYouChange>;
  /** What you change of the views the app ships, by id, each entry the fields it changes, and of its sections by each one's id, such as `"name": "Lately"` (shared/views/view.ts). */
  views: Record<string, ViewChange>;
  /** How many approvals a PR needs before it counts as approved, by repository as `owner/name`; a repository not named counts as approved when GitHub says so (shared/sessions/prs.ts). */
  approvals: Record<string, number>;
  /** What you change of the plugins, the app's and your own, by the plugin's name, such as `"enabled": false` (shared/plugins/settings.ts). */
  plugins: PluginChanges;
  /** What a menu does with an item that cannot be taken now: leaves it out, or shows it dimmed with why on its hover. */
  unavailableItems: UnavailableItems;
}

/** What the window keeps of the Editor: one per window, whatever the layout places. */
export interface EditorUi {
  /** Docked beside the terminal, where the layout places it, rather than opening as a drawer over the terminal area. */
  docked: boolean;
  view: DiffView;
  /** Changes that only touch whitespace left out of a file's diff. */
  ignoreWs: boolean;
  /** A file's unchanged lines folded back to a few around each change, where the whole file is shown otherwise. */
  changesOnly: boolean;
}

/** A file for an Editor window of its own: the file, and how its diff is drawn there, a new window starting from these picks and then keeping its own; `docked` means nothing there. */
export interface DetachedFile {
  ref: FileRef;
  picks: EditorUi;
  /** The name of the session a file outside git or an artifact belongs to, which a window, holding files of any session, says in the tab's tooltip; null for a checkout's file, and for a session the main window does not know. */
  session: string | null;
}

/** A file sent to an Editor window: as a preview unless `keep`, with `spot` brought into sight, into the window `into` names by its id, a new one, or the one last focused. */
export interface EditorWindowOpen {
  file: DetachedFile;
  keep: boolean;
  spot: Spot | null;
  into: number | 'new' | 'last';
}

/** An Editor window as another window lists it: its id, its name (the file it shows) and the keys of the files it holds. */
export interface EditorWindowSummary {
  id: number;
  name: string;
  keys: string[];
}

/** What the window keeps of the history beside the terminal. */
export interface HistoryUi {
  /** Docking picked: open over a tab's terminal, it is a column beside it rather than a drawer over it. */
  docked: boolean;
  /** The docked column's width in px; null before it was dragged, taking about the drawer's width. */
  width: number | null;
}

export interface UiState {
  /** The query field's text, as typed; the pills and date presets write their terms into it. */
  query: string;
  /** Whether the query's help, folded at the foot of the filters, was left unfolded. */
  queryHelpOpen: boolean;
  /**
   * Whether the tab bar shows every row of tabs, or only one, the row of the tab on show where there is one.
   * Open by default, every tab in sight; the terminal area's part of the stored view, where the rest is the sidebar's.
   */
  tabBarExpanded: boolean;
  /** The Editor's part: whether it is docked beside the terminal or opens as a drawer over it, and how it draws a file's diff. */
  editor: EditorUi;
  /** The history's part: whether it is docked beside the terminal or opens as a drawer over it, and the docked column's width. */
  history: HistoryUi;
  /** Folded-away projects, by repo root. */
  collapsedProjects: string[];
  /** Folded-away groups, by group id. */
  collapsedGroups: string[];
  /** Parents whose children are folded away, by session id. */
  collapsedParents: string[];
  /**
   * The folds made WHILE filtering, which are a separate state from the three above.
   * Filtering opens the whole tree so a match is never hidden, and folding from there is a way through the results rather than a statement about how the sidebar should look — so it applies only while a filter is on, and the three are emptied the moment you change the filter or end it.
   * Stored all the same, because the filter itself is restored: coming back to the same results and not the same view would be the very thing this exists to prevent.
   */
  filterCollapsedProjects: string[];
  filterCollapsedGroups: string[];
  filterCollapsedParents: string[];
  /** Sidebar width in px; null until it has been dragged. */
  sidebarWidth: number | null;
  /** How far the session list was scrolled, in px. */
  scrollTop: number;
  /** Where the layout tree was left: dragged sizes, folded groups, shown tabs. */
  panelState: PanelState;
}

import type { LayoutReport, NodeState, NodeStateChange, PanelContext, PanelData, PanelLink, PanelRunEvent, PanelRunRequest, PanelShells, PanelState, PathBase, PathCheck, PathKind, WorkingTree } from './panels';
import type { FolderName } from './helpers/folders';
import type { ArtifactFrame } from './editor/artifacts';
import type { FileRef, Spot } from './editor/refs';
import type { BaseCandidate, BaseLayers, DiffCommit, DiffPicks, DiffQuestion, DiffSummaryRead, DiffView, FileDiff, FolderListing, PathCheckout, SessionFileDiff, TouchedFile } from './diff/types';
import type { NeedsYouChange, NeedsYouRegistry } from './status/needs-you';
import type { MatchSeen } from './query/match-changes';
import type { ViewChange, ViewDef } from './views/view';
import type { PluginLinks } from './plugins/stored-link';
import type { PluginChanges } from './plugins/settings';
import type { LogLevel } from './helpers/log';
import type { Look } from './status/looks';
import type { LeaveButton, RunningAtLaunch, SettingsChange, SettingsSaved, SettingsView, SetAsideNews, SetAsideRunning, UnavailableItems, UndoRunning } from './config/settings';

export interface ClaudeUiApi {
  listSessions(): Promise<SessionSummary[]>;
  /**
   * Session `id`'s requests and replies, for a caller that holds `known` exchanges of `generation` (0 and 0 the first time).
   * The first call reads the whole transcript and later ones only what was appended; see HistorySlice for how to apply the answer.
   * With `copy`, the stamp of one of its superseded copies, that copy is read instead.
   */
  getHistory(id: string, known: number, generation: number, copy?: string): Promise<HistorySlice>;
  /** Whether a worktree of this name already exists for the repo (blocks creating a duplicate). */
  worktreeExists(repoRoot: string, name: string): Promise<boolean>;
  /** Fires when a session transcript on disk is created or changes (debounced). */
  onSessionsChanged(callback: () => void): void;
  /** Fires once when the app is shutting down, before its terminals are torn down. */
  onQuitting(callback: () => void): void;
  /** Fires once at startup when the `claude` CLI cannot be found on PATH. */
  onClaudeMissing(callback: () => void): void;
  /** Session ids the user has pinned. */
  getPinned(): Promise<string[]>;
  /** Toggle a session's pin; resolves to the updated pinned list. */
  togglePin(id: string): Promise<string[]>;
  /** Requests and messages pinned in any session's history, by their ids. */
  getHistoryPins(): Promise<Record<string, HistoryPin>>;
  /** Pin request or message `id` with what a list of pins shows of it, or unpin it; returns every history pin after the change. */
  toggleHistoryPin(id: string, pin: Pick<HistoryPin, 'kind' | 'session' | 'text' | 'time'>): Promise<Record<string, HistoryPin>>;
  /** Finished session ids mapped to when they were finished (epoch ms; 0 = unknown). */
  getFinished(): Promise<Record<string, number>>;
  /** Mark sessions finished in one write, each keeping when it was finished if it already is, so a second call leaves the finished map as it is; resolves to the updated finished map; `withParent` names the parent each child among them was finished with. */
  finish(ids: string[], withParent?: Record<string, string>): Promise<Record<string, number>>;
  /** Make sessions unfinished in one write, whatever their state, and every child finished with a parent among them, so a second call leaves the finished map as it is; resolves to the updated finished map; `by` says a session resumed in claude did, rather than you. */
  unfinish(ids: string[], by?: 'resume'): Promise<Record<string, number>>;
  /**
   * Delete a session: move its transcript file to the trash and drop it from metadata.
   * The renderer confirms first via its own modal.
   */
  deleteSession(id: string): Promise<void>;
  /** Session ids open as tabs, in order, persisted for restore on next launch. */
  getOpenSessions(): Promise<string[]>;
  /** The open tabs and which of them run, written together. */
  setOpenSessions(ids: string[], running: string[]): void;
  /** The open sessions that were running when the open tabs were last written. */
  getRunningSessions(): Promise<string[]>;
  /** The sessions marked as needing you, by session id, each with every reason it was marked for. */
  getNeedsYou(): Promise<Record<string, NeedsYou[]>>;
  /** The needs-you categories and types in force: the ones the app ships, with `needsYou` in settings.json applied where it can be used. */
  getNeedsYouTypes(): Promise<NeedsYouRegistry>;
  /** Hear of the categories and types in force again whenever a change to settings.json changes them. */
  onNeedsYouTypes(callback: (registry: NeedsYouRegistry) => void): void;
  /** The views in force: the ones the app ships, with `views` in settings.json applied where it can be used. */
  getViews(): Promise<ViewDef[]>;
  /** Hear of the views in force again whenever a change to settings.json changes them. */
  onViews(callback: (views: ViewDef[]) => void): void;
  /** Each plugin's kinds of link and its last good links, in the order the plugins were given. */
  getPluginLinks(): Promise<PluginLinks[]>;
  /** Hear of them whole again whenever a plugin's links or kinds change. */
  onPluginLinks(callback: (links: PluginLinks[]) => void): void;
  /** Take every session's reasons of `types` off, each into its history as settled `off`: the types were switched off. */
  settleNeedsYouTypes(types: string[]): void;
  /** Take each session's `resolved` reasons off, each into its history as settled `resolved`: GitHub took back what they were marked for. */
  resolveNeedsYou(resolved: Record<string, NeedsYou[]>): void;
  /** Mark sessions as needing you for `reasons`; each is added beside a session's other reasons, replacing one of its kind, which goes to the session's history (`markedWithHistory`). */
  markNeedsYou(ids: string[], reasons: NeedsYou[]): void;
  /** Take a session's needs-you mark off, whether or not it had one, its reasons going to its history as settled by `by`. */
  clearNeedsYou(id: string, by: SettledBy): void;
  /** Put a session's reasons back as they were, each from its own time, as Undo of a close or a finish does, and take them back off its history. */
  restoreNeedsYou(id: string, reasons: NeedsYou[]): void;
  /** What was last seen of the PRs the sessions link; null before it was ever kept, which is the first run. */
  getPrSeen(): Promise<PrSeen | null>;
  /** Keep what was last seen of the PRs, in place of what was kept before. */
  setPrSeen(seen: PrSeen): void;
  /** What the needs-you types last saw of the sessions' links; null before it was ever kept. */
  getNeedsYouSeen(): Promise<MatchSeen | null>;
  /** Keep what the needs-you types last saw, in place of what was kept before. */
  setNeedsYouSeen(seen: MatchSeen): void;
  /** The sessions set aside, by session id. */
  getSetAside(): Promise<Record<string, SetAside>>;
  /** Set sessions aside in one write, `due` the moment they come back, or null for whenever, from `at` or now, as Undo puts a mark back as it was; a mark already there is replaced. */
  markSetAside(ids: string[], due: number | null, at?: number): void;
  /** Set sessions aside by your choice, in one write, `due` the moment they come back, or null for whenever: each mark replaced, and each one's standing reminder settled into its history as `set-aside` (`markedSetAsideAnew`). */
  setAsideAnew(ids: string[], due: number | null): void;
  /** Take sessions' set-aside marks off in one write, whether or not each had one; `by` says a prompt there did, rather than you. */
  clearSetAside(ids: string[], by?: 'prompt'): void;
  /** When each session was last kept out of the review, by session id (epoch ms). */
  getKept(): Promise<Record<string, number>>;
  /** Keep sessions out of the review from `at` or now, in one write; a stamp already there is replaced. */
  keep(ids: string[], at?: number): void;
  /** Take sessions' keep stamps off, in one write, as Keep's Undo does. */
  unkeep(ids: string[]): void;
  /** Link a session to the PR at `url`, a GitHub pull request page, unless it is linked to it already; the listing gives it among the session's PRs from the first listing that names the session. */
  linkSessionPr(id: string, url: string): void;
  /** Hold a session to the link of a plugin's `kind` at `url`, unless it is held to it already; the plugins of that kind are handed it and print it among the session's links. */
  holdSessionLink(id: string, kind: string, url: string): void;
  /** Settle the set-aside marks that have come due by `now` (`cameDue`): each goes, and, while `remind` says the reminder's type is on, a session not marked as needing you is marked with a reminder. */
  setAsideCameDue(now: number, remind: boolean): void;
  /** How the app closed before this window opened: what a session running then is marked for. */
  getLastClosed(): Promise<ClosedHow>;
  /** Open session -> the crons claude had scheduled for it when its claude went, as the open tabs were last written. */
  getScheduledWhenStopped(): Promise<Record<string, ScheduledTask[]>>;
  /** The crons the open tabs whose claude went had scheduled, by session, written beside the open tabs (`setOpenSessions`); a session not open is dropped. */
  setScheduledWhenStopped(bySession: Record<string, ScheduledTask[]>): void;
  /** Which open session to reopen on; null means open on no tab. */
  getActiveSession(): Promise<string | null>;
  /** repoRoot -> the session last looked at there, so switching projects returns you where you were. */
  getActiveSessionByProject(): Promise<Record<string, string>>;
  setActiveSession(id: string | null, repoRoot?: string): void;
  getActiveProject(): Promise<string | null>;
  setActiveProject(folder: string | null): void;
  /**
   * Session id -> note text.
   * Only sessions WITH a note appear.
   */
  getNotes(): Promise<Record<string, string>>;
  /** Write or clear a session's note (blank clears); resolves to the updated map. */
  setNote(id: string, note: string): Promise<Record<string, string>>;
  /** The sidebar's view state — search, filters, folds, width, scroll — as it was last left. */
  getUiState(): Promise<UiState>;
  setUiState(state: UiState): void;
  /** The app's preferences: each one in force, and what is wrong with the file (shared/config/settings.ts). */
  getSettings(): Promise<SettingsView>;
  /**
   * Change the app's preferences, in `settings.json`; resolves to the settings as they then stand.
   * Validated here as well as in the dialog: the main process is what hands the flags to a session, so it is what has to be sure of them.
   * Refused, saying why in `refused`, when a value is not one the setting may hold, or when the file does not parse or holds no object, since the app will not write over it.
   */
  setSettings(change: SettingsChange): Promise<SettingsSaved>;
  /** Fires with the settings as they now stand when the settings file changed, other than by the app's own write. */
  onSettingsChanged(callback: (view: SettingsView) => void): void;
  /**
   * Whether this window has no OS title bar, so the renderer has to draw one, plus the current maximized state.
   * Asked once at startup: it is decided by the platform and cannot change while the app runs.
   */
  getWindowChrome(): Promise<WindowChrome>;
  /**
   * Whether the app runs under WSL, by claude's own rule (`runsOnWsl`, src/main/platform/platform.ts).
   * Asked once at startup: it cannot change while the app runs.
   */
  isWsl(): Promise<boolean>;
  /**
   * The files copied in Windows, as Linux paths, for a paste under WSL that brought no text (`copiedFiles`, src/main/platform/clipboard.ts).
   * None where the clipboard holds an image, which is left to claude, where nothing was copied, without wl-clipboard, and where Windows cannot be asked.
   */
  copiedFiles(): Promise<string[]>;
  /** `path` as Windows reaches it, under WSL (`windowsPath`, src/main/platform/clipboard.ts); null off WSL and where it cannot be turned. */
  windowsPath(path: string): Promise<string | null>;
  minimizeWindow(): void;
  toggleMaximizeWindow(): void;
  closeWindow(): void;
  /**
   * Begin a window gesture: an edge or corner ('n', 'se', …) to resize, or 'move' to drag the window.
   * Moving is ours rather than a drag region because a drag region brings Chromium's own double-click-to-maximize, which cannot be suppressed.
   * See docs/architecture/window.md § The window's own chrome.
   */
  startWindowResize(edge: string, pointer?: { x: number; y: number }): void;
  /** Offset of the gesture from where it started — total, not incremental. */
  resizeWindowBy(dx: number, dy: number): void;
  endWindowResize(): void;
  /** Fires when the window is maximized or restored, including when a window manager did it. */
  onWindowMaximized(handler: (maximized: boolean) => void): void;
  getProjectNames(): Promise<Record<string, string>>;
  setProjectName(repoRoot: string, name: string): Promise<Record<string, string>>;
  /** Every group plus the session -> group membership. */
  getGroupState(): Promise<GroupState>;
  /**
   * Create a group in a project, optionally moving a session into it in the same step (the row menu's "New group…" does both).
   * A blank name creates nothing.
   */
  createGroup(name: string, repoRoot: string | null, sessionId?: string): Promise<GroupState>;
  renameGroup(id: string, name: string): Promise<GroupState>;
  /** Delete a group; its members become ungrouped and the sessions themselves are untouched. */
  deleteGroup(id: string): Promise<GroupState>;
  /** Move sessions into a group, or out of any group with a null groupId, in one write; a parent takes its children, and a child moved without its parent leaves it. */
  moveSessionsToGroup(sessionIds: string[], groupId: string | null): Promise<GroupState>;
  /** Make a session a parent, the session a piece of work hangs from; a child cannot be one. */
  makeParent(id: string): Promise<GroupState>;
  /** A parent no longer one; its children stay where they are, each its own session again. */
  removeAsParent(id: string): Promise<GroupState>;
  /** Attach sessions to a parent as its children, moving them into its group. */
  attachToParent(sessionIds: string[], parentId: string): Promise<GroupState>;
  detachFromParent(sessionIds: string[]): Promise<GroupState>;
  /** File a session that goes on from another, a `/clear`'s successor or a fork, where the other's work is: its group, and its parent. */
  carryOver(from: string, to: string): Promise<GroupState>;
  /**
   * Reorder a group within its own project.
   * Other projects' groups keep their positions.
   */
  moveGroup(id: string, move: OrderMove): Promise<GroupState>;
  /**
   * The projects' display order, oldest known first.
   * Empty until the first seed.
   */
  getProjectOrder(): Promise<string[]>;
  /**
   * Give every one of `roots` a slot, and hand back the resulting order.
   * Unknown roots go to the front (a new project should be noticed); the very first call seeds the order from `roots` as given, so nothing jumps on the run that introduces this.
   */
  seedProjectOrder(roots: string[]): Promise<string[]>;
  /** Reorder one project among the `shown` ones, the projects on screen, stepping over the rest (`movedProject`, src/shared/sessions/grouping.ts). */
  moveProject(repoRoot: string, move: OrderMove, shown: string[]): Promise<string[]>;
  /**
   * Note, for the record, that `/clear` replaced session `from` with session `to`.
   * Data collection: nothing reads it back.
   * The app is the only thing that can observe the two are connected, and only at the moment it happens.
   */
  recordClear(from: string, to: string, title: string): Promise<void>;
  /** Open a folder picker; resolves to the chosen path or null if cancelled. */
  pickFolder(): Promise<string | null>;
  /** Open an http(s) URL in the browser; one main refuses or could not hand on comes back through `onOpenFailed`. */
  openExternal(url: string): void;
  /** A link `openExternal` could not hand on, and what went wrong. */
  onOpenFailed(callback: (url: string, problem: string) => void): void;
  /** What GitHub says of `prs`, asked with `gh` (`src/main/sessions/pr-status.ts`); a merged one is not asked again while the app runs. */
  prStatuses(prs: PrRef[]): Promise<PrStatusRead>;
  /** Find the PRs sessions created, or posted on by an id, asked with `gh` (`src/main/sessions/pr-find.ts`), each found one linked to its session as the app's own link. */
  findPrs(toFind: PrToFind[]): Promise<PrsFound>;
  /** Current status per session id (busy | ready | background | waiting). */
  getAllStatuses(): Promise<Record<string, string>>;
  /**
   * Subscribe to live status changes.
   * `tab` is the reporting terminal's token (empty for a session claude-ui is not running), and `event` the hook event that reported it (empty from a file written before the hook named it).
   * `background` comes with that status alone: the type claude gives each piece of work still running after the turn ended, such as `shell` or `subagent`.
   * `prompt` comes with a `UserPromptSubmit` alone: what was submitted, yours or a turn claude started itself, and `source` with it where claude says where it came from.
   */
  onSessionStatus(callback: (id: string, status: string, tab: string, event: string, background?: string[], prompt?: string, source?: string) => void): void;
  /**
   * Subscribe to a claude starting on a session: which session the terminal `tab` runs from now, and why, as claude's SessionStart says (`startup`, `resume`, `clear`; a compaction's is a status instead).
   * It arrives for every such start, of a session with a status already too, which `onSessionStatus` never hears of.
   */
  onSessionStart(callback: (id: string, tab: string, source: string) => void): void;
  /**
   * Subscribe to a session changing model.
   * Only a live switch arrives here; a session's model at rest comes from its transcript, which records which model answered.
   */
  onSessionModel(callback: (id: string, model: string) => void): void;
  /**
   * Subscribe to the tasks claude has scheduled for a session, as its last `Stop` listed them, each time main sees that list written again: an empty list once a turn ends with none, once a claude starts on the session, or once its status files have gone.
   * Not read at launch, since no claude outlives a quit; a resumed claude's own tasks arrive with its next `Stop`.
   */
  onSessionScheduled(callback: (id: string, tasks: ScheduledTask[]) => void): void;
  /** Clear a session's status (removes its status file). */
  clearStatus(id: string): void;
  /**
   * Open a terminal in `cwd` running claude as `launch` describes.
   * Resolves to a terminal id.
   */
  startTerminal(cwd: string, launch: TerminalLaunch): Promise<number>;
  /**
   * Open a plain login shell in `cwd` for a terminal panel, with the context in its environment.
   * Same terminal id space, same data, exit, input and stop calls.
   * `owner` names the panel's shell it is, so the quit can keep where it was then as where that shell's next one starts.
   */
  startShell(cwd: string, context: PanelContext, owner: { entryId: string; shellId: string }): Promise<number>;
  /** What runs in a panel's shell besides the shell itself, by name, or null when nothing does, or the shell has gone. */
  terminalForeground(id: number): Promise<string | null>;
  onTerminalData(callback: (id: number, data: string) => void): void;
  /** A pty's exit: its code, and the signal that ended it, 0 for none; a death by a signal comes with code 0. */
  onTerminalExit(callback: (id: number, exitCode: number, signal?: number) => void): void;
  sendTerminalInput(id: number, data: string): void;
  resizeTerminal(id: number, cols: number, rows: number): void;
  /** End a session or a shell outright: `SIGTERM` to its group, `SIGKILL` if it is still there after the grace period. */
  killTerminal(id: number): void;
  /**
   * Ask claude to leave through its own exit, Ctrl-C twice, and three times when `thirdPress` says the caller takes the first to go elsewhere, as to a turn it takes to be under way, which the first press interrupts.
   * Nothing follows it: claude may ask something on its way out and wait for the answer, so a session that has not gone is ended with `killTerminal`.
   */
  closeTerminal(id: number, thirdPress: boolean): void;
  /**
   * The layout file as main last read it.
   * Validated in the renderer (panels/layout.ts).
   */
  getLayout(): Promise<LayoutReport>;
  /** Resolve a panel's path option against `base` and check it is what it `must` be; the run and the shell start resolve the same way. */
  checkPath(value: string, base: PathBase, must: PathKind): Promise<PathCheck>;
  /** Fires with a fresh report whenever anything in the config folder changes (debounced). */
  onLayoutChanged(callback: (report: LayoutReport) => void): void;
  /**
   * Keep what changed in the window — a size dragged to, a fold, a panel picked — in the app's file beside the layout, by node id.
   * Refused, saying why in `refused`, for a change that is not one a node can carry, or when that file does not parse, since the app will not write over it.
   */
  setLayoutState(changes: NodeStateChange[]): Promise<{ refused: string | null }>;
  /** Move the tree's state from before the config folder into the app's file beside the layout, once; the window works out what it was, since only it has the tree. */
  moveLayoutState(nodes: Record<string, NodeState>): Promise<{ refused: string | null }>;
  /**
   * Run a `command` panel's command in its context; a run already going for the entry is stopped first.
   * Output arrives through `onPanelRun`.
   */
  runPanel(request: PanelRunRequest): void;
  /** Stop an entry's run, because its panel was hidden or removed. */
  stopPanel(entryId: string): void;
  /**
   * Subscribe to every run's events.
   * `token` is the one the run was requested with, so a superseded run's tail can be told apart.
   */
  onPanelRun(callback: (entryId: string, token: string, event: PanelRunEvent) => void): void;
  /** The git working tree at `dir`, as a fingerprint of what git reports there, for a panel that runs again when it changes (src/main/panels/git-state.ts). */
  panelTree(dir: string): Promise<WorkingTree>;
  /** What the app keeps for a panel: the sessions its rows started, the group last picked for one, and a terminal panel's shells. */
  getPanelData(entryId: string): Promise<PanelData>;
  /** Keep a terminal panel's shells as they are now, whole, for the next launch. */
  setPanelShells(entryId: string, shells: PanelShells): Promise<void>;
  /** Remember a session a panel's row is starting, and the group it was filed in; answers with the panel's data as written. */
  linkPanelSession(entryId: string, sessionId: string, link: Omit<PanelLink, 'startedAt'>, filed: { repoRoot: string; groupId: string | null }): Promise<PanelData>;
  /** Fires when a panel's data changed: a session linked, or one forgotten because it is gone. */
  onPanelDataChanged(callback: (entryId: string, data: PanelData) => void): void;
  /** The files `question` lists for the checkout `dir` is in, with the base and the commit it is measured against (src/main/diff/read.ts). */
  diffSummary(dir: string, question: DiffQuestion): Promise<DiffSummaryRead>;
  /** The repositories inside `dir`, up to three folders down, a checkout of the repository `dir` is in left out (src/main/diff/nested.ts). */
  nestedRepositories(dir: string): Promise<string[]>;
  /** One file's hunks against the commit a summary named, with `context` unchanged lines around each change, whitespace-only changes left out with `ignoreWs`. */
  diffFile(dir: string, against: string, file: string, from: string | null, context: number, ignoreWs: boolean): Promise<FileDiff>;
  /** The absolute path `file`'s changes since session `session` first changed it, with `context` unchanged lines around each change, whitespace-only changes left out with `ignoreWs` (src/main/diff/session-file.ts). */
  sessionFileDiff(session: string, file: string, context: number, ignoreWs: boolean): Promise<SessionFileDiff>;
  /** Each of `candidates` as the absolute path of a file on disk, a relative one read from `dir` and one starting `~/` from the home folder; null where there is no file (src/main/files/resolve.ts). */
  resolvePaths(dir: string, candidates: string[]): Promise<(string | null)[]>;
  /** The page of the artifact at `url` that session `session` published, for the Editor's frame (src/main/files/artifact-frames.ts). */
  artifactFrame(session: string, url: string): Promise<ArtifactFrame>;
  /** The checkout the absolute path `file` is in; null for a path no repository holds, or one its repository ignores. */
  pathCheckout(file: string): Promise<PathCheckout | null>;
  /** Every file session `session`'s file tools, its subagents' included, read or changed with a call that succeeded; none for a session with no transcript (src/main/sessions/touched.ts). */
  sessionTouched(session: string): Promise<TouchedFile[]>;
  /** The entries directly in the folder `dir`, each marked ignored as its repository says, or all of them with `inIgnored`, for a folder inside one git ignores (src/main/files/folder.ts). */
  listFolder(dir: string, inIgnored: boolean): Promise<FolderListing>;
  /** Watch `dirs` for the panel `owner`, in place of what it asked before; none stops its watching (src/main/files/folder-watch.ts). */
  watchFolders(owner: string, dirs: string[]): void;
  /** Fires when a folder some panel watches changed, once it has stayed quiet a moment. */
  onFolderChanged(callback: (dir: string) => void): void;
  /** The commits between the commit a summary named and `HEAD`, newest first. */
  diffCommits(dir: string, against: string): Promise<DiffCommit[]>;
  /** Every local and remote branch that is no symbolic ref, the one `dir` has out included, which the base of Since branched can be set to. */
  diffBaseCandidates(dir: string): Promise<BaseCandidate[]>;
  /** The commits `ref` would count as the branch's own; null when it shares no history with it. */
  diffBaseCount(dir: string, ref: string): Promise<number | null>;
  /** What each layer of the base gives for the checkout at `dir`: its branch's kept base, none for a detached one, its project's, each saying whether it is gone, and the convention's guess. */
  diffBaseLayers(dir: string): Promise<BaseLayers>;
  /** Keep `ref` as the base for the branch `dir` has out, or for its whole project, or clear it with `null`. */
  setDiffBase(dir: string, scope: 'branch' | 'project', ref: string | null): Promise<void>;
  /** Keep an Explorer's picks as they are now, whole, in its data file. */
  setDiffPicks(entryId: string, picks: DiffPicks): Promise<void>;
  /** Open a file in an Editor window of its own (src/main/window/editor-windows.ts): the one holding it already, whatever `open.into` says, else as `open.into` says. */
  toEditorWindow(open: EditorWindowOpen): void;
  /** In an Editor window: the file it was made for; null in any other window. */
  detachedFile(): Promise<DetachedFile | null>;
  /** In an Editor window: the files it holds now, in their order, and the one on show, after any change to them. */
  detachedTabs(refs: FileRef[], shown: FileRef | null): void;
  /** Fires in an Editor window when a file is sent to it. */
  onEditorWindowOpen(callback: (file: DetachedFile, keep: boolean, spot: Spot | null) => void): void;
  /** Fires in every window when the Editor windows or the files they hold change: every one of them in the main window, every other one in an Editor window. */
  onEditorWindows(callback: (windows: EditorWindowSummary[]) => void): void;
  /** The window at the screen point `x`, `y`, where a tab dragged out of this window was let go of: an Editor window by its id, the main window, or none, this window counting as none. */
  windowAt(x: number, y: number): Promise<number | 'main' | null>;
  /** In an Editor window: put `ref` back in the main window's Editor. */
  returnEditorFile(ref: FileRef): void;
  /** Fires in the main window when an Editor window puts a file back. */
  onEditorFileReturned(callback: (ref: FileRef) => void): void;
  /** Where each of the app's own folders is, for Settings to show. */
  getFolders(): Promise<Record<FolderName, string>>;
  /** Open one of the app's own folders in the OS file manager, by name; the window never sends a path. */
  openFolder(name: FolderName): void;
  /**
   * Write a line of the window's own to the app's log.
   * `area` is a short lowercase word; main checks both and cuts a long line.
   */
  log(level: LogLevel, area: string, message: string): void;
}
