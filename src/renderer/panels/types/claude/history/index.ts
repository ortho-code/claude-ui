import type { SupersededCopy } from '../../../../../shared/types';
import { store } from '../../../../state/app';
import { tabOnShow } from '../../../../state/on-show';
import { openLink } from '../../../plugins/open-link';
import { open } from '../../../plugins/openers';
import { registerSessionView, type SessionView, type SessionViewPlace } from '../session-view';
import { HistoryBar } from './bar';
import { HistoryView } from './view';

/**
 * The history as the terminal area's session view (session-view.ts): the view and its bar, reading the session on show's transcript and its older copies, and its pins.
 */

/** The history built, and the place the terminal area offered it, once it did. */
let built: { history: HistoryView; place: SessionViewPlace } | null = null;

/** The older copies of session `id`, from the listing. */
function copiesOf(id: string | null): readonly SupersededCopy[] {
  return (id ? store.get().sessions.find((session) => session.id === id)?.supersededCopies : undefined) ?? [];
}

function makeHistory(place: SessionViewPlace): SessionView {
  const history = new HistoryView({
    getHistory: (id, known, generation, copy) => window.claudeUi.getHistory(id, known, generation, copy),
    toggleHistoryPin: (id, pin) => window.claudeUi.toggleHistoryPin(id, pin),
    openExternal: (url) => window.claudeUi.openExternal(url),
    // A link to a file reads a relative path from the folder of the tab on show, whose history this is, as its terminal's links do.
    openLink: (link) => {
      const tab = tabOnShow(store.get());
      if (tab) openLink(link, tab.session.cwd, (url) => open({ kind: 'url', url }));
    },
    leave: () => place.leave(),
    open: () => place.open(),
    place: (state) => place.place(history.el, state),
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
  void window.claudeUi.getHistoryPins().then((pins) => history.setPins(pins));
  /** The session followed, whose older copies it shows. */
  let following: string | null = null;
  // A listing can bring or take an older copy of the session followed.
  store.watch(['sessions'], () => history.setCopies(copiesOf(following)));
  return {
    el: history.el,
    bar: bar.el,
    // Listed on the drawer's rail while the tab on show has requests to show.
    entry: { icon: 'clock', label: 'History', listed: () => history.size > 0 },
    get shown() {
      return history.shown;
    },
    get standing() {
      return history.standing;
    },
    follow: (session) => {
      following = session;
      history.follow(session);
      // After the follow, so a session the history has just moved to brings its own copies.
      history.setCopies(copiesOf(session));
    },
    forget: (session) => history.forget(session),
    setShown: (shown) => history.setShown(shown),
    setStandalone: (sentence, start) => history.setStandalone(sentence, start),
    close: () => history.close(),
    step: (by) => history.step(by),
    openLast: () => bar.pickLast(),
    setLive: (live) => bar.setLive(live),
    transcriptGrew: () => void history.refresh(),
  };
}

registerSessionView(makeHistory);

/** Open the history of the tab on show, as every way in does, on its session's older copy `stamp`. */
export function showOlderCopy(stamp: string): void {
  built?.place.open();
  built?.history.showCopy(stamp);
}
