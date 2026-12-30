import type { MenuItem } from '@ortho-code/claude-ui-plugin-kit/app';
import type { SessionSummary } from '../../../../shared/types';
import { severalItems } from '../../plugins/session-actions';
import { placedBefore } from '../../../rules/session-actions';
import { setUnavailable, unavailable } from '../../../ui/unavailable';
import { openMenu } from '../../../ui/menu';

/**
 * The plugins' items in the bar of selecting several (decision 0393): a button each, after the bar's own unless its item names the ones it goes before (`placedBefore`), drawn again with the bar, for the sessions ticked; a finished bar has only those of actions a finished session's menu has too.
 */

/** The class of a plugin's button in the bar, among the bar's own. */
export const PLUGIN_ACT = 'bulk-plugin';

/** The bars heard, each once, by one listener for every press of a plugin's button. */
const heard = new WeakSet<HTMLElement>();

const hear = (bar: HTMLElement): void => {
  if (heard.has(bar)) return;
  heard.add(bar);
  bar.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>(`button.${PLUGIN_ACT}`);
    if (button === null || unavailable(button)) return;
    const run = runs.get(button);
    if (run !== undefined) run();
  });
};

/** Each button's run, for the press that comes after the bar drew it. */
const runs = new WeakMap<HTMLButtonElement, () => void>();

/**
 * Draw the plugins' buttons in `bar` for `sessions`, ticked and on show, unticking them with `done` once one ran.
 * A `before` names the bar's buttons on show and the plugins'; the bar's own stay where they are, so one with the focus keeps it as the bar is drawn again.
 */
export function drawPluginActs(bar: HTMLElement, sessions: readonly SessionSummary[], finished: boolean, done: () => void): void {
  hear(bar);
  for (const button of bar.querySelectorAll(`:scope > .${PLUGIN_ACT}`)) button.remove();
  const items = sessions.length === 0 ? [] : severalItems(sessions, { surface: 'bar' }, finished);
  const own = [...bar.querySelectorAll<HTMLButtonElement>(':scope > button:not([hidden])')].map((button) => ({ name: button.dataset.act ?? '', button }));
  const added = items.map(({ name, item, before }) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = PLUGIN_ACT;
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
    return { name, button, before };
  });
  // Each plugin's button goes in before the button after it in the placed order, from the end, so the bar's own are never moved.
  const placed = placedBefore([...own, ...added]);
  const ownButtons = new Set(own.map(({ button }) => button));
  placed.reduceRight<HTMLButtonElement | null>((next, { button }) => {
    if (!ownButtons.has(button)) bar.insertBefore(button, next);
    return button;
  }, null);
}
