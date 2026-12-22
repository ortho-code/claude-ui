import { store } from '../../../state/app';
import { newButtonFollows, railStatusFollowsSessions } from './index';
import { fallBackIfEmptied, refreshSwitcher } from './switcher';
import { applyDatePickerMinDate, closeFilters, filtersFollow, linkPillsFollow } from './filter';
import { watchList } from './list';
import { watchViewMenu } from './view-menu';
import { watchViewCard } from './view-card';
import { watchLinkMarking } from '../../../state/link-marking';

/**
 * What the sidebar follows in the store, registered by renderer.ts beside the terminal area's (docs/architecture/processes.md § The store): its rules, which set state as they are told, before any repaint, then its repaints.
 * Inside each block the order is the type's own; no order across the two types matters (measured in 08a6ac4).
 */
export const sessionsWatch = {
  rules(): void {
    // What the switcher's projects are made of changed, and the project on show may have none left.
    // The tabs are among them: a session with no transcript yet is in its project only through its tab.
    store.watch(['sessions', 'finished', 'pendingDeletes', 'tabs'], fallBackIfEmptied, { reads: ['activeProject'] });
    // What GitHub says of the PRs the listing links, asked as they change and on a timer after.
    // The plugins' kinds marking sessions as needing you, as their links or what is known of them change.
    watchLinkMarking();
  },

  repaints(): void {
    // The listing moved: the calendar's first day is the oldest session's.
    store.watch(['sessions'], applyDatePickerMinDate);
    // The list, its tabs' marks and its dots, each told of only what it draws again (list.ts).
    watchList();
    // The view menu names the view on show, unavailable while what is ticked is (view-menu.ts).
    watchViewMenu();
    // The view card's button, unavailable with the view menu, and the card, while open, following the view on show (view-card.ts).
    watchViewCard();
    // The filters opened or shut: Clear and close follows.
    store.watch(['filterPanelOpen'], filtersFollow);
    // A plugin's kinds of link or session fields came or went: the pills under Links and Marks follow.
    store.watch(['pluginKinds', 'pluginSessionFields'], linkPillsFollow, { reads: ['filter'] });
    // What is ticked on show sets the filter aside, so it shuts the filters, which stand outside the sidebar that hides them meanwhile.
    store.watch(['showingTicked'], (view) => {
      if (view.showingTicked !== null) closeFilters();
    });
    // The switcher counts every project's sessions, rolls up their statuses and names the project on show.
    // A session with no transcript yet is in its project only through its tab, so the tabs are among what it counts.
    // The strength order, and the categories that place a reason in it, decide which state each roll-up shows.
    store.watch(['sessions', 'sessionsRead', 'statuses', 'acked', 'needsYou', 'setAside', 'pluginSessionData', 'pluginHolds', 'finished', 'pendingDeletes', 'projectNames', 'projectOrder', 'activeProject', 'tabs', 'settings', 'needsYouTypes'], refreshSwitcher, { frame: true });
    // + New names the project on show and says when its folder is gone, from the switcher's projects, which a project's name and the sessions make.
    store.watch(['sessions', 'finished', 'pendingDeletes', 'tabs', 'projectNames', 'activeProject'], newButtonFollows, { reads: ['statuses', 'acked', 'needsYou', 'setAside', 'pluginSessionData', 'pluginHolds', 'projectOrder', 'settings', 'needsYouTypes'] });
    // The sidebar's rail icon waits while any session anywhere waits for you: the switcher's roll-up, from the same sessions.
    store.watch(['sessions', 'statuses', 'acked', 'needsYou', 'setAside', 'pluginSessionData', 'pluginHolds', 'finished', 'pendingDeletes', 'tabs', 'settings', 'needsYouTypes'], railStatusFollowsSessions, { reads: ['projectNames', 'projectOrder'], frame: true });
  },
};
