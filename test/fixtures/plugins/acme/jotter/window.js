/* global window -- a plugin's window code runs in the window, where it is given */
// A plugin with window code only, loaded as the window starts, that keeps a jot beside a session in what the app keeps for it, and shows it in an item of the session's menu and in a mark.
// Each change its session data watch hears adds one to `window.acmeHeard`; what `keep` refuses is kept in `window.acmeRefused`; the part of the session `window.acmeAskAtStart` names, as `activate` read it, is `window.acmeAtStart`.

export function activate(app) {
  // Its options as it reads them, in `window.acmeOptions`, again at each change it hears; as it read them in `activate`, in `window.acmeFirstOptions`.
  window.acmeOptions = app.options.get();
  window.acmeFirstOptions = window.acmeOptions;
  app.options.watch(() => (window.acmeOptions = app.options.get()));
  // The sessions it hears a prompt for, in `window.acmePrompts`; those a finish finished, in `window.acmeFinished`, and those a finish's Undo gave back, in `window.acmeUnfinished`.
  app.sessions.onPrompt((id) => (window.acmePrompts = [...(window.acmePrompts ?? []), id]));
  app.sessions.onFinish((ids) => {
    window.acmeFinished = [...(window.acmeFinished ?? []), ...ids];
    return () => (window.acmeUnfinished = [...(window.acmeUnfinished ?? []), ...ids]);
  });
  // Each session it hears go on from another, as `[from, to, how]`, and each one a delete took, in `window.acmeLog` in the order heard, beside what `before` of its own start was handed.
  const log = (entry) => (window.acmeLog = [...(window.acmeLog ?? []), entry]);
  app.sessions.onContinued((from, to, how) => log(['continued', from, to, how]));
  app.sessions.onDelete((ids) => log(['deleted', ...ids]));
  // Starts a session from the one whose menu it is pressed in, keeping a jot for it first; the id it answered in `window.acmeStarted`.
  app.actions.register({
    id: 'start-from',
    place: 'open',
    item: (session) => ({
      label: 'Start from here',
      run: () =>
        void app.sessions
          .start(session.cwd, {
            from: session.id,
            before: (id) => {
              log(['before', id]);
              // `window.acmeBeforeRejects` makes it answer a promise that rejects.
              return window.acmeBeforeRejects ? Promise.reject(new Error('acme before broke')) : app.sessionData.keep(id, { text: 'started here' });
            },
          })
          .then((id) => (window.acmeStarted = id)),
    }),
  });
  // Its own data as `activate` read it, in `window.acmeOwnAtStart`; as each change its data watch hears leaves it, in `window.acmeOwn`; an item keeps the session's title as it.
  window.acmeOwnAtStart = app.data.get() ?? null;
  app.data.watch(() => (window.acmeOwn = app.data.get() ?? null));
  app.actions.register({ id: 'keep-own', place: 'organise', item: (session) => ({ label: 'Keep as its own', run: () => void app.data.keep({ last: session.title }) }) });
  // What the plugin it recommends offers, asked when the item is pressed: its greeting, or null without it, in `window.acmeRecommended`.
  app.actions.register({ id: 'greet', place: 'organise', item: () => ({ label: 'Greet', run: () => (window.acmeRecommended = app.recommended('acme/actions')?.greet() ?? null) }) });
  if (window.acmeAskAtStart) window.acmeAtStart = app.sessionData.get(window.acmeAskAtStart) ?? null;
  app.sessionData.watch(() => (window.acmeHeard = (window.acmeHeard ?? 0) + 1));
  app.actions.register({
    id: 'jot',
    place: 'organise',
    item: (session) => {
      const jot = app.sessionData.get(session.id);
      return jot === undefined ? { label: 'Jot', run: () => void app.sessionData.keep(session.id, { text: 'jotted' }) } : { label: `Unjot ${jot.text}`, run: () => void app.sessionData.keep(session.id, null) };
    },
  });
  // Asks for the jot in the app's prompt, a field of several lines starting at the jot it has, and keeps what is answered.
  app.actions.register({
    id: 'write',
    place: 'organise',
    item: (session) => ({
      label: 'Write a jot…',
      run: async () => {
        const text = await app.look.promptText({ title: `Jot: ${session.title}`, line: 'What to remember', value: app.sessionData.get(session.id)?.text ?? '', ok: 'Keep', multiline: true });
        if (text !== null) void app.sessionData.keep(session.id, { text });
      },
    }),
  });
  app.actions.register({
    id: 'jot-badly',
    place: 'organise',
    item: (session) => ({
      label: 'Jot badly',
      run: () => {
        try {
          void app.sessionData.keep(session.id, () => 'a function');
        } catch (error) {
          window.acmeRefused = [...(window.acmeRefused ?? []), error.message];
        }
      },
    }),
  });
  // A mark on every session with a jot, on every surface, saying the jot; a press counts in `window.acmeMarkPressed`, and `window.acmeMarkThrows` makes it throw as it is asked.
  app.marks.register({
    id: 'jot',
    icon: 'book',
    of: (session, { surface }) => {
      if (window.acmeMarkThrows) throw new Error('acme mark broke');
      const jot = app.sessionData.get(session.id);
      if (jot === undefined) return null;
      return { mark: { tooltip: `Jotted on ${surface}: ${jot.text}`, press: () => (window.acmeMarkPressed = (window.acmeMarkPressed ?? 0) + 1) }, tooltipLine: `Jot: ${jot.text}`, headerLine: `Jotted: ${jot.text}` };
    },
  });
  // A mark that shows nowhere and only says lines, for a session with a jot.
  app.marks.register({ id: 'quiet', icon: 'eye', of: (session) => (app.sessionData.get(session.id) === undefined ? null : { mark: null, headerLine: 'A quiet line' }) });
  // A button at the row's end on every session, its icon saying whether it has a jot, a press jotting or unjotting it.
  app.marks.register({
    id: 'star',
    icon: 'star',
    at: 'end',
    of: (session) => {
      const jotted = app.sessionData.get(session.id) !== undefined;
      return { mark: { tooltip: jotted ? 'Unjot' : 'Jot', icon: jotted ? 'star-filled' : 'star', press: () => void app.sessionData.keep(session.id, jotted ? null : { text: 'starred' }) } };
    },
  });
  // What `register` refuses of a mark, each message kept in `window.acmeMarkRefused`.
  for (const refused of [{ id: 'unlisted', icon: 'book', of: () => null }, { id: 'jot', icon: 'book', of: () => null }, { id: 'misplaced', icon: 'book', at: 'middle', of: () => null }]) {
    try {
      app.marks.register(refused);
    } catch (error) {
      window.acmeMarkRefused = [...(window.acmeMarkRefused ?? []), error.message];
    }
  }
  return null;
}
