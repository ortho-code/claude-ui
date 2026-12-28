/* global window, document -- a plugin's window code runs in the window, where it is given */
// A plugin with window code only, loaded as the window starts, that draws a view of the session on show and reads what such a view reads.
// `window.acmeViewer` keeps what it was told: why registering a transcript reader was refused, the session it follows, where the terminal area last placed it, and how often the transcript of the session on show may have grown.
// `window.acmeCopies(id)` and `window.acmeFinished(id)` answer a session's older copies and whether it is finished, as `sessions.byId` gives them, `window.acmeShowTab(id)` shows a session's tab, and `window.acmeLink(link, folder)` opens a link.

export function activate(app) {
  const told = (window.acmeViewer = { refused: null, following: null, placed: null, grew: 0 });
  const el = document.createElement('section');
  el.className = 'acme-viewer';
  const view = {
    el,
    bar: null,
    entry: { icon: 'list', label: 'Viewer', listed: () => true },
    follow: (session) => {
      told.following = session;
      el.textContent = session ?? '';
    },
    forget: () => undefined,
    placed: (where, how) => (told.placed = { where, sentence: how && 'sentence' in how ? how.sentence : null }),
    step: () => false,
    openLast: () => undefined,
    setLive: () => undefined,
  };
  // Registered at once where the place is free, and refused where it is not, its own second registration among those.
  for (let tries = 0; tries < 2; tries += 1) {
    try {
      app.transcriptReader.register(() => view);
    } catch (error) {
      told.refused = error.message;
    }
  }
  app.sessions.watch(['transcripts'], () => (told.grew += 1));
  window.acmeCopies = (id) => app.sessions.byId(id)?.supersededCopies ?? null;
  window.acmeShowTab = (id) => app.terminalArea.showTab(id);
  window.acmeFinished = (id) => app.sessions.byId(id)?.finished ?? null;
  window.acmeLink = (link, folder) => app.openers.openLink(link, folder);
  return null;
}
