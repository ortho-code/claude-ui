import type { AppApi } from '@ortho-code/claude-ui-plugin-kit/app';

/** Pins' window code, loaded as the window starts, since its star and its field read a pin at the first draw. */
export function activate(app: AppApi): void {
  // A pinned session's part is `true`, and an unpinned one has none, so being pinned is having a part.
  const pinned = (id: string): boolean => app.sessionData.get(id) === true;
  const toggle = (id: string): Promise<void> => app.sessionData.keep(id, pinned(id) ? null : true);
  app.marks.register({
    id: 'pin',
    icon: 'star',
    at: 'end',
    // On a row of the session list alone, where a pin says where the session sits.
    of: (session, { surface }) => {
      if (surface !== 'row') return null;
      const on = pinned(session.id);
      return { mark: { tooltip: on ? 'Unpin' : 'Pin', icon: on ? 'star-filled' : 'star', press: () => void toggle(session.id) } };
    },
  });
  // "in list" on every surface, a tab's too: a pin says where a session sits in the list, which the tab bar does not follow.
  // First among the marks you set, before the app's Mark as read.
  app.actions.register({ id: 'pin', place: 'organise', item: (session) => ({ label: pinned(session.id) ? 'Unpin' : 'Pin in list', run: () => void toggle(session.id), before: ['mark-read'] }) });
}
