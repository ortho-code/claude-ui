import type { PanelView } from '@ortho-code/claude-ui-plugin-kit/app';
import { element } from '../ui/dom';
import { setUnavailable } from '../ui/unavailable';
import { iconSvg } from './icons';

/**
 * THE SWITCH BETWEEN A PANEL'S VIEWS, one button per view: a list panel's header draws it (tree.ts) with each view's icon.
 * Its look is in `tree.css`, beside the rail's, whose rules it shares: the one on show filled at rest as a rail's panel on show is.
 */

/** A view's button in a panel's switch, in the compact box the header's other button takes; the view on show is marked pressed, and a press on it does nothing, nor on one that cannot be shown now, which says why. */
export function viewButton(view: PanelView, shown: boolean, pick: () => void): HTMLButtonElement {
  const button = element('button', 'icon-btn compact panel-view');
  button.type = 'button';
  button.setAttribute('aria-label', view.label);
  button.setAttribute('aria-pressed', String(shown));
  setUnavailable(button, view.unavailable ?? null, view.label);
  button.innerHTML = iconSvg(view.icon);
  if (!shown && view.unavailable === undefined) button.addEventListener('click', pick);
  return button;
}
