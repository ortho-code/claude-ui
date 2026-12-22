import type { SessionSummary } from '../../../../shared/types';
import { severalItems } from '../../plugins/session-actions';
import { setUnavailable, unavailable } from '../../../ui/unavailable';
import { openMenu, type MenuItem } from '../../../ui/menu';

/**
 * The plugins' items in the bar of selecting several (decision 0393): a button each, after the bar's own, drawn again with the bar, for the sessions ticked; a finished bar has only those of actions a finished session's menu has too.
 */

/** Where the plugins' buttons sit in `bar`, made once, after the bar's own, with one listener for every press. */
const place = (bar: HTMLElement): HTMLElement => {
  let held = bar.querySelector<HTMLElement>(':scope > .bulk-plugins');
  if (held === null) {
    held = document.createElement('span');
    held.className = 'bulk-plugins';
    held.addEventListener('click', (event) => {
      const button = (event.target as HTMLElement).closest('button');
      if (button === null || unavailable(button)) return;
      const run = runs.get(button);
      if (run !== undefined) run();
    });
    bar.append(held);
  }
  return held;
};

/** Each button's run, for the press that comes after the bar drew it. */
const runs = new WeakMap<HTMLButtonElement, () => void>();

/** Draw the plugins' buttons in `bar` for `sessions`, ticked and on show, unticking them with `done` once one ran. */
export function drawPluginActs(bar: HTMLElement, sessions: readonly SessionSummary[], finished: boolean, done: () => void): void {
  const held = place(bar);
  const items = sessions.length === 0 ? [] : severalItems(sessions, { surface: 'bar' }, finished);
  held.replaceChildren(
    ...items.map(({ name, item }) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.act = name;
      button.textContent = item.label;
      setUnavailable(button, item.disabled ?? null, item.label);
      // As every act of the bar does, it unticks what it acted on once it went ahead: at once, or once a run that answers whether it did says so, a dialog called off unticking nothing.
      const ran = (run: (() => unknown) | undefined) => (): void => {
        const went: unknown = run?.();
        if (went instanceof Promise) void went.then((did: unknown) => did !== false && done());
        else done();
      };
      // An item with a submenu opens it, each of its items unticking as the item itself would.
      const { submenu } = item;
      runs.set(button, submenu === undefined ? ran(item.onSelect) : () => openMenu(button, submenu.map((child): MenuItem => (child.onSelect === undefined ? child : { ...child, onSelect: ran(child.onSelect) }))));
      return button;
    }),
  );
}
