/**
 * The views the app shipped as its own until they became the views plugin's, by the bare id a layout, `settings.json` or a kept pick of an older build may still name, each with the full id it has now; and `grouped`, a kept pick from before there were views, which is Unfinished.
 * This is old data being moved, the one reason the app's code names a plugin it ships.
 */
const MOVED: Readonly<Record<string, string>> = {
  unfinished: 'claude-ui/views/unfinished',
  recent: 'claude-ui/views/recent',
  finished: 'claude-ui/views/finished',
  review: 'claude-ui/views/review',
  now: 'claude-ui/views/now',
  grouped: 'claude-ui/views/unfinished',
};

/** The full id `id` names now, where it is the bare id of a view that moved; null for any other. */
export const movedViewId = (id: string): string | null => (Object.hasOwn(MOVED, id) ? MOVED[id]! : null);

/** `id` as it is named now: a moved view's full id for its bare one, any other as it is. */
export const viewIdNow = (id: string): string => movedViewId(id) ?? id;
