/**
 * Whether a session is among the finished ones (`finishedView`) or the rest, as the switcher counts them and as the projects whose sessions are all finished are found (`finishedOnlyProjects`); a session on its way to the trash is in neither.
 */
export function inView(key: string, finishedView: boolean, finished: { has(key: string): boolean }, pendingDeletes: ReadonlySet<string>): boolean {
  return !pendingDeletes.has(key) && finished.has(key) === finishedView;
}
