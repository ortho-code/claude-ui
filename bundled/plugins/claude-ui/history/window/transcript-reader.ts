import type { AppApi, SessionInfo, TranscriptReader, TranscriptReaderPlace } from '@ortho-code/claude-ui-plugin-kit/app';
import { callsTo } from '@ortho-code/claude-ui-plugin-kit/app/helpers';
import type { HistoryMainCalls } from '../calls';
import { HistoryBar } from './bar';
import { HistoryView } from './view';

/**
 * The history as the terminal area's transcript reader: the view and its bar, reading the session on show's transcript and its older copies through its main code, and its pins.
 */

/** The history built, and the place the terminal area offered it, once it did. */
let built: { history: HistoryView; place: TranscriptReaderPlace } | null = null;

/** The older copies of session `id`, as the app lists them. */
function copiesOf(app: AppApi, id: string | null): SessionInfo['supersededCopies'] {
  return (id ? app.sessions.byId(id)?.supersededCopies : undefined) ?? [];
}

/** Build the history in the place the terminal area offers it, reaching the app through `app`. */
export function makeHistory(app: AppApi, place: TranscriptReaderPlace): TranscriptReader {
  const call = callsTo<HistoryMainCalls>(() => app.main);
  const history = new HistoryView({
    getHistory: (id, known, generation, copy) => call('history', app.sessions.byId(id)?.transcript ?? '', known, generation, copy),
    toggleHistoryPin: (id, pin) => call('togglePin', id, pin),
    openExternal: (url) => app.openers.open({ kind: 'url', url }),
    // A link to a file reads a relative path from the folder of the session on show, whose history this is, as its terminal's links do.
    openLink: (link) => {
      const shown = app.sessions.shown();
      if (shown) app.openers.openLink(link, shown.cwd);
    },
    leave: () => place.leave(),
    open: () => place.open(),
    fullScreenButton: place.fullScreenButton,
  });
  // Its bar, beside the terminal area: picking an entry on it opens the history there, from live or not.
  const bar = new HistoryBar(
    history,
    (entry) => {
      place.open();
      history.goTo(entry.k, entry.part);
    },
    () => place.open(),
  );
  history.onLayout = () => {
    bar.refresh();
    place.relist();
  };
  history.onScroll = () => bar.moveBand();
  built = { history, place };
  const readPins = (): void => void call('pins').then((pins) => history.setPins(pins));
  readPins();
  // Its main code started again holds no reads: the history is read again from the start, and its pins with it.
  app.main.onRestart(() => {
    history.readFromStart();
    readPins();
  });
  /** The session followed, whose older copies it shows. */
  let following: string | null = null;
  // A listing can bring or take an older copy of the session followed.
  app.sessions.watch(['sessions'], () => history.setCopies(copiesOf(app, following)));
  // What was added to the transcript of the session on show.
  app.sessions.watch(['transcripts'], () => void history.refresh());
  return {
    el: history.el,
    bar: bar.el,
    // Listed on the drawer's rail while the tab on show has requests to show.
    entry: { icon: 'clock', label: 'History', listed: () => history.size > 0 },
    follow: (session) => {
      following = session;
      history.follow(session);
      // After the follow, so a session the history has just moved to brings its own copies.
      history.setCopies(copiesOf(app, session));
    },
    forget: (session) => history.forget(session),
    placed: (where, how) => history.placed(where, how),
    step: (by) => history.step(by),
    openLast: () => bar.pickLast(),
    setLive: (live) => bar.setLive(live),
  };
}

/** Open the history of session `id`'s tab on its older copy `stamp`, the tab shown first, without starting claude where it has none. */
export function showOlderCopy(app: AppApi, id: string, stamp: string): void {
  app.terminalArea.showTab(id);
  built?.place.open();
  built?.history.showCopy(stamp);
}
