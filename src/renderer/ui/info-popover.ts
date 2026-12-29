import { placeMenu } from './menu';
import { infoIcon } from './svg';
import { setTooltip } from './tooltip';
import './popover.css';
import './info-popover.css';

/**
 * AN EXPLANATION behind an i: a button that opens a small popover under itself, over what is there, so nothing moves.
 * One is open at a time; its button again, a press outside it, Esc, a scroll that moves the button or a change of the window's size shuts it.
 */

/** How to shut the explanation that is open, if one is. */
let shutOpen: (() => void) | null = null;

/** Shut the explanation that is open, for whoever takes its button off the page. */
export const closeInfo = (): void => shutOpen?.();

/** An i named `label` that opens what `content` gives, asked afresh at each press. */
export function infoButton(label: string, content: () => Node[]): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'icon-btn info-button';
  button.innerHTML = infoIcon(14);
  button.setAttribute('aria-label', label);
  button.setAttribute('aria-expanded', 'false');
  setTooltip(button, label);
  button.addEventListener('click', () => {
    if (button.getAttribute('aria-expanded') === 'true') closeInfo();
    else open(button, label, content());
  });
  return button;
}

function open(button: HTMLButtonElement, label: string, content: Node[]): void {
  closeInfo();
  const popover = document.createElement('div');
  popover.className = 'popover info-popover';
  popover.setAttribute('role', 'dialog');
  popover.setAttribute('aria-label', label);
  const body = document.createElement('div');
  body.className = 'info-popover-body';
  body.append(...content);
  popover.append(body);
  document.body.append(popover);
  placeMenu(popover, body, button, 'start');
  button.setAttribute('aria-expanded', 'true');
  button.classList.add('menu-open');
  // Each listens on the window as the event comes down, before a dialog under the popover hears it.
  const listening = new AbortController();
  const on = { capture: true, signal: listening.signal };
  shutOpen = () => {
    listening.abort();
    popover.remove();
    button.setAttribute('aria-expanded', 'false');
    button.classList.remove('menu-open');
    shutOpen = null;
  };
  const outside = (event: Event): boolean => !(event.target instanceof Node && popover.contains(event.target));
  window.addEventListener('pointerdown', (event) => {
    // The button's own press shuts it itself.
    if (outside(event) && !(event.target instanceof Node && button.contains(event.target))) closeInfo();
  }, on);
  window.addEventListener('scroll', (event) => {
    // One elsewhere, such as a terminal's as its output comes in, leaves the button where it is.
    if (event.target instanceof Node && event.target.contains(button)) closeInfo();
  }, on);
  window.addEventListener('resize', closeInfo, on);
  window.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    // This Esc shuts the explanation alone, never the dialog it stands over.
    event.stopPropagation();
    closeInfo();
  }, on);
}
