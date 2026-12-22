/* global window -- a plugin's window code runs in the window, where it is given */
// A plugin with window code only, loaded as the window starts, that holds a session's needs-you reasons back, marks a nudge of its own, and orders what it puts off by when it comes back, in a view of its own.
// Its items: Hold back everything keeps `{ holds: true }`, Hold back until now keeps the moment `window.acmeNow` gives, Let go forgets the part, Nudge marks its nudge where nothing needs you yet, Settle nudge takes it off into `window.acmeSettled`, and Put nudge back restores that.

export function activate(app) {
  const item = (id, label, run) => app.actions.register({ id, place: 'organise', item: (session) => ({ label, run: () => run(session.id) }) });
  item('hold-all', 'Hold back everything', (id) => void app.sessionData.keep(id, { holds: true }));
  item('hold-now', 'Hold back until now', (id) => void app.sessionData.keep(id, { holds: window.acmeNow }));
  item('let-go', 'Let go', (id) => void app.sessionData.keep(id, null));
  item('nudge', 'Nudge', (id) => app.needsYou.mark([id], 'nudge', window.acmeNow, { ifNone: true }));
  item('settle', 'Settle nudge', (id) => (window.acmeSettled = app.needsYou.settle([id], 'nudge')));
  item('put-back', 'Put nudge back', () => app.needsYou.restore(window.acmeSettled));
  // Put off: a session at a time, or several from the bar or a close's toast; it marks them, stops their claude (closing the tab where `window.acmeClose` is set), and its toast's Undo forgets the marks and puts back the tabs a close took.
  const putOff = (ids, putBack) => {
    for (const id of ids) void app.sessionData.keep(id, { later: true });
    const undo = () => {
      for (const id of ids) void app.sessionData.keep(id, null);
      putBack?.();
    };
    app.sessions.stop(ids, { close: window.acmeClose === true, toast: { said: `Put off ${ids.length}`, undo } });
  };
  app.actions.register({
    id: 'put-off',
    place: 'organise',
    item: (session) => ({ label: 'Put off', run: () => putOff([session.id]) }),
    several: (sessions, { surface, putBack }) => (surface === 'bar' && sessions.length > 3 ? { label: 'Put off', unavailable: 'Too many at once', run: () => undefined } : { label: 'Put off', run: () => putOff(sessions.map((session) => session.id), putBack) }),
  });
  // A session put off says when it comes back as a line among its states, and nothing else.
  app.marks.register({
    id: 'later',
    icon: 'list',
    of: (session) => {
      const part = app.sessionData.get(session.id);
      return part?.later ? { mark: null, stateLine: `Back at ${part.due ?? 'whenever'}` } : null;
    },
  });
  return null;
}
