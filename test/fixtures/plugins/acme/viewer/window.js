/* global window -- a plugin's window code runs in the window, where it is given */
// A plugin with window code only, loaded as the window starts, that reads what a view of the session on show reads.
// `window.acmeViewer` keeps what it was told: why registering a session view was refused, and how often the transcript of the session on show may have grown.
// `window.acmeCopies(id)` answers a session's older copies as `sessions.byId` gives them, and `window.acmeShowTab(id)` shows a session's tab.

export function activate(app) {
  const told = (window.acmeViewer = { refused: null, built: false, grew: 0 });
  try {
    app.sessionView.register(() => {
      told.built = true;
      throw new Error('acme viewer was built');
    });
  } catch (error) {
    told.refused = error.message;
  }
  app.sessions.watch(['transcripts'], () => (told.grew += 1));
  window.acmeCopies = (id) => app.sessions.byId(id)?.supersededCopies ?? null;
  window.acmeShowTab = (id) => app.sessions.showTab(id);
  return null;
}
