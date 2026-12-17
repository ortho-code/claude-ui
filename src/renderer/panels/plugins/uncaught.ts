import { threw } from './guard';

/**
 * A THROW NO CALL OF THE APP'S CAUGHT, from a callback a plugin handed the app, such as a menu item's, or a listener or timer of its own: an `Error` whose recorded stack shows a plugin's module is named with the plugin of the innermost such frame, found by the address its module was loaded from, and said and counted as any throw of the plugin's.
 * Anything else is the app's, and left as it is: an `Error` whose stack shows no plugin's module, and a thrown value that is no `Error`, which has no stack.
 */
export function hearUncaught(plugins: () => readonly { name: string; base: string }[]): void {
  const blame = (event: Event, error: unknown): void => {
    // The first line is the message, which may name any address; the frames follow it, innermost first.
    const frames = error instanceof Error ? (error.stack ?? '').split('\n').slice(1) : [];
    const plugin = frames.map((frame) => plugins().find((each) => frame.includes(each.base))).find((each) => each !== undefined);
    if (!plugin) return;
    // Said under the window and in the log as the plugin's, rather than again as the window's own.
    event.preventDefault();
    threw(plugin.name, 'code of its own the app did not call', error);
  };
  window.addEventListener('error', (event) => blame(event, event.error));
  window.addEventListener('unhandledrejection', (event) => blame(event, event.reason));
}
