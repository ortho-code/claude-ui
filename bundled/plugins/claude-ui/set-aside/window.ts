import type { AppApi, SessionInfo } from '@claude-ui/plugin-kit/app';
import { presetsProblem } from './window/choices';
import { setAsideDialog, type SetAsideTarget } from './window/dialog';
import { timeOfDay } from './window/time';

/** What its items go before: in a session's menu, the notes' Add note… and else the groups' Move to group; on the bar of selecting several, Move to group and else the bar's Stop. */
const IN_MENU = ['claude-ui/notes/note', 'claude-ui/groups/move'];
const ON_BAR = ['claude-ui/groups/move', 'stop'];

/**
 * SET ASIDE: a session put away until a day or whenever, with a bookmark on it, its needs-you reasons held back meanwhile, and a reminder when its day comes.
 * The plugin keeps a part beside each session it sets aside, which its manifest's fields, sort and hold read from the window's first draw.
 */

/** What the plugin keeps beside a session it set aside: until when, null for whenever; since when; and how far its needs-you reasons are held back, those from before it was set aside, or every one while `news` says to wait. */
interface Part {
  due: number | null;
  at: number;
  holds: number | true;
}

/** The options as the settings give them, each at its default until the window has read them or where one is wrong. */
interface Options {
  running: 'stop-close' | 'stop' | 'keep';
  news: 'show' | 'wait';
  choices: readonly string[];
  time: string;
}

const DEFAULTS: Options = { running: 'stop-close', news: 'show', choices: ['tomorrow', 'in 1w', 'whenever'], time: '09:00' };

/** The longest it waits between looks for a day come: a timer set for the soonest is held to this, so a day a sleeping machine slept through is found within the hour of waking. */
const LOOK_AT_LEAST_EVERY_MS = 60 * 60 * 1000;

/** What the notes plugin offers, while it is in force: a session's note, and writing it. */
interface Notes {
  noteOf(id: string): string | undefined;
  write(id: string, text: string): Promise<void>;
}

const isNotes = (value: unknown): value is Notes => typeof value === 'object' && value !== null && typeof (value as Notes).noteOf === 'function' && typeof (value as Notes).write === 'function';

/** A part as kept, read; undefined for none, or for one that does not read. */
function partOf(raw: unknown): Part | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const { due, at, holds } = raw as Record<string, unknown>;
  if ((due !== null && typeof due !== 'number') || typeof at !== 'number') return undefined;
  return { due, at, holds: holds === true || typeof holds === 'number' ? holds : at };
}

/** What the plugin's parts are read through, and how a day is put in words. */
interface Plugin {
  app: AppApi;
  part: (id: string) => Part | undefined;
  /** The words after "Set aside": ", whenever", or " until Tue 3 Nov, 09:00". */
  until: (due: number | null) => string;
  options: () => Options;
}

/** The options in force, a wrong one at its default. */
function optionsOf(app: AppApi): Options {
  const given = app.options.get();
  const choices = given.choices !== undefined && presetsProblem(given.choices) === null ? (given.choices as string[]) : DEFAULTS.choices;
  const time = typeof given.time === 'string' && timeOfDay(given.time) !== null ? given.time : DEFAULTS.time;
  return { running: (given.running as Options['running'] | undefined) ?? DEFAULTS.running, news: (given.news as Options['news'] | undefined) ?? DEFAULTS.news, choices, time };
}

/** A wrong option said under the window, which is then at its default, and taken back once they are right. */
function sayProblems(app: AppApi): void {
  const given = app.options.get();
  const wrongChoices = given.choices === undefined ? null : presetsProblem(given.choices);
  if (wrongChoices !== null) app.notes.problem(`its choices are not used: ${wrongChoices}`);
  else if (typeof given.time === 'string' && timeOfDay(given.time) === null) app.notes.problem(`its time ${JSON.stringify(given.time)} is not a time of day as "HH:MM", so ${DEFAULTS.time} is used.`);
  else app.notes.problem(null);
}

/** Take sessions' marks off, noted in the usage record as cleared, `by` a prompt where it was not you. */
function clear({ app, part }: Plugin, ids: readonly string[], by?: 'prompt'): void {
  const marked = ids.filter((id) => part(id) !== undefined);
  for (const id of marked) void app.sessionData.keep(id, null);
  if (by === undefined) app.usage.decided('clear', marked);
  else app.usage.decided('clear', marked, by);
}

/**
 * Set aside…: the dialog for `sessions`, then each marked in one go, the reminder an earlier mark left settled, the note written where it changed, and what `running` says done to their tabs, under one toast whose Undo puts it all back, and the tabs a close removed with `putBack`.
 * Answers whether it went ahead; called off, it brings back what was on show with `again`.
 */
async function setAside(plugin: Plugin, ask: ReturnType<typeof setAsideDialog>, sessions: readonly SessionInfo[], putBack?: () => void, again?: () => void): Promise<boolean> {
  const { app, part, until } = plugin;
  const one = sessions.length === 1 ? sessions[0]! : null;
  const ids = sessions.map((session) => session.id);
  const offered = app.recommended('claude-ui/notes');
  const notes = isNotes(offered) ? offered : null;
  const mark = one === null ? undefined : part(one.id);
  const noteBefore = one !== null && notes !== null ? (notes.noteOf(one.id) ?? '') : null;
  const target: SetAsideTarget = { what: one === null ? `${sessions.length} sessions` : one.title, standing: mark === undefined ? null : `Now set aside${until(mark.due)}.`, note: noteBefore, notesStay: one === null && notes !== null };
  const { running, news, choices, time } = plugin.options();
  const answer = await ask(target, { choices, time });
  if (answer === null) {
    again?.();
    return false;
  }
  const now = Date.now();
  const before = new Map(ids.map((id) => [id, app.sessionData.get(id)]));
  // The reminder an earlier mark left is what that mark brought when its day came; the new mark brings its own.
  const settled = app.needsYou.settle(ids, 'reminder');
  for (const id of ids) void app.sessionData.keep(id, { due: answer.due, at: now, holds: news === 'wait' ? true : now } satisfies Part);
  const noteChanged = one !== null && notes !== null && answer.note !== null && answer.note !== noteBefore;
  if (noteChanged) void notes.write(one.id, answer.note!);
  app.usage.decided('set-aside', ids);
  const undo = (): void => {
    for (const [id, was] of before) void app.sessionData.keep(id, was ?? null);
    app.needsYou.restore(settled);
    if (noteChanged) void notes.write(one.id, noteBefore!);
    putBack?.();
  };
  const said = `Set ${one === null ? `${ids.length} sessions` : `"${one.title}"`} aside${until(answer.due)}`;
  // Kept running, no tab is touched, and the toast still says what was done.
  app.sessions.stop(running === 'keep' ? [] : ids, { close: running === 'stop-close', toast: { said, undo } });
  return true;
}

/** The bookmark on a session set aside, with its words in its tooltip, its menu's header and among its states; Set aside… and Clear set aside in its menu, the bar of selecting several and a close's toast. */
function registerMarkAndActions(plugin: Plugin): void {
  const { app, part, until } = plugin;
  let ask: ReturnType<typeof setAsideDialog> | null = null;
  const open = (sessions: readonly SessionInfo[], putBack?: () => void, again?: () => void): Promise<boolean> => setAside(plugin, (ask ??= setAsideDialog(app.look)), sessions, putBack, again);
  app.marks.register({
    id: 'set-aside',
    icon: 'bookmark',
    of: (session) => {
      const mark = session.finished ? undefined : part(session.id);
      if (mark === undefined) return null;
      const label = `Set aside${until(mark.due)}`;
      return { mark: { tooltip: label }, tooltipLine: label, headerLine: label, stateLine: label };
    },
  });
  app.actions.register({
    id: 'set-aside',
    place: 'organise',
    item: (session) => ({ label: 'Set aside…', run: () => open([session]), before: IN_MENU }),
    several: (sessions, { putBack, again }) => ({ label: 'Set aside…', run: () => open(sessions, putBack, again), before: ON_BAR }),
  });
  app.actions.register({
    id: 'clear',
    place: 'organise',
    item: (session) => (part(session.id) === undefined ? { label: 'Clear set aside', unavailable: 'Not set aside', run: () => undefined, before: IN_MENU } : { label: 'Clear set aside', run: () => clear(plugin, [session.id]), before: IN_MENU }),
    // A close's toast offers it for the sessions it closed that are set aside; the bar of selecting several does not.
    several: (sessions, { surface }) => {
      const marked = sessions.filter((session) => part(session.id) !== undefined).map((session) => session.id);
      return surface === 'closed' && marked.length > 0 ? { label: 'Clear set aside', run: () => clear(plugin, marked) } : null;
    },
  });
}

/** A prompt you typed there takes the mark off; a finish takes it off too, and its Undo puts it back as it was. */
function listenToSessions(plugin: Plugin): void {
  const { app, part } = plugin;
  app.sessions.onPrompt((id) => clear(plugin, [id], 'prompt'));
  app.sessions.onFinish((ids) => {
    const marked = ids.flatMap((id) => (part(id) === undefined ? [] : [[id, app.sessionData.get(id)] as const]));
    for (const [id] of marked) void app.sessionData.keep(id, null);
    return () => {
      for (const [id, was] of marked) void app.sessionData.keep(id, was);
    };
  });
}

/**
 * Settle what has come due, now and whenever the parts change, and look again for the soonest mark still to come, an hour from now at the latest.
 * A day coming takes the mark off and marks the reminder, at its day, where nothing needs you yet, while a session that needs you already shows what it needed you for again, unread, since the hold went with the mark; a finished session's mark, found while the plugin was off, just goes.
 */
function watchDays({ app }: Plugin): void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const lookForDue = (): void => {
    const now = Date.now();
    let soonest = now + LOOK_AT_LEAST_EVERY_MS;
    for (const [id, raw] of app.sessionData.all()) {
      const mark = partOf(raw);
      if (mark === undefined) continue;
      if (app.sessions.byId(id)?.finished === true) void app.sessionData.keep(id, null);
      else if (mark.due !== null && mark.due <= now) {
        app.needsYou.mark([id], 'reminder', mark.due, { ifNone: true });
        void app.sessionData.keep(id, null);
      } else if (mark.due !== null) soonest = Math.min(soonest, mark.due);
    }
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(lookForDue, Math.max(0, soonest - now));
  };
  lookForDue();
  app.sessionData.watch(lookForDue);
}

/** Every mark holding back what `news` says, those from before it was set aside, or every one: as the plugin starts, and whenever the options change, a build's marks moved without it among them; each wrong option said as it starts and as they change. */
function followOptions(plugin: Plugin): void {
  const { app } = plugin;
  const holdAsNewsSays = (): void => {
    // Every option has a default, so none at all means the settings naming this plugin have not arrived yet, as for a plugin switched on later; `watch` hears them.
    if (Object.keys(app.options.get()).length === 0) return;
    const { news } = plugin.options();
    for (const [id, raw] of app.sessionData.all()) {
      const mark = partOf(raw);
      const holds = news === 'wait' ? true : mark?.at;
      if (mark !== undefined && mark.holds !== holds) void app.sessionData.keep(id, { ...mark, holds: holds! } satisfies Part);
    }
  };
  sayProblems(app);
  holdAsNewsSays();
  app.options.watch(() => {
    sayProblems(app);
    holdAsNewsSays();
  });
}

export function activate(app: AppApi): null {
  const plugin: Plugin = {
    app,
    part: (id) => partOf(app.sessionData.get(id)),
    until: (due) => (due === null ? ', whenever' : ` until ${app.look.momentInLanguage(due)}`),
    options: () => optionsOf(app),
  };
  registerMarkAndActions(plugin);
  listenToSessions(plugin);
  watchDays(plugin);
  followOptions(plugin);
  return null;
}
