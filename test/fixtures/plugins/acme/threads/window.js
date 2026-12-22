/* global window -- a plugin's window code runs in the window, where it is given */
// A plugin with window code only, loaded as the window starts, that nests sessions in threads of its own, a nesting the list draws while the setting `nesting` names it, and widens a finish and an unfinish by a thread's sessions.
// A head's part is `{ head: true }`, a session in a thread `{ in: <head's id> }`, with `with: <head's id>` once it was finished with its head.
// What it hears is recorded in `window.acmeThreads`; `window.acmeThreadsAsk` makes its finish ask first, and `window.acmeThreadsThrow` makes its rules throw.

export function activate(app) {
  const did = (entry) => (window.acmeThreads = [...(window.acmeThreads ?? []), entry]);
  const where = (holds) => [...app.sessionData.all()].filter(([, part]) => holds(part)).map(([id]) => id);
  const threadOf = (head) => where((part) => part?.in === head);
  app.sessions.widenFinish((ids, { ticked }) => {
    if (window.acmeThreadsThrow) throw new Error('no threads today');
    const more = ids.filter((id) => app.sessionData.get(id)?.head === true).flatMap(threadOf);
    if (more.length === 0) return null;
    return { more, ...(window.acmeThreadsAsk || ticked ? { ask: { title: 'Finish the thread?', lines: [`With it: ${more.length}.`] } } : {}) };
  });
  app.sessions.widenUnfinish((ids) => {
    if (window.acmeThreadsThrow) throw new Error('no threads today');
    return where((part) => ids.includes(part?.with));
  });
  app.sessions.onFinish((ids, act) => {
    did(['finish', ids, act]);
    for (const id of ids) {
      const part = app.sessionData.get(id);
      if (part?.in !== undefined) void app.sessionData.keep(id, act.includes(part.in) ? { in: part.in, with: part.in } : { in: part.in });
    }
  });
  return null;
}
