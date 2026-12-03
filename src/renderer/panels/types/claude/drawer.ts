import { element } from '../../../ui/dom';
import type { DrawerEntry } from '../../contract';
import { drawFullScreenButton, fullScreenButton } from '../../headers';
import { iconSvg } from '../../icons';
import { railCount, railItem, railStrip, showRailCount } from '../../rail';
import './drawer.css';

const BACK_TO_THE_DRAWER = 'Back to the drawer';

/** How the drawer stands: closed; over a live claude, slid in beside it with claude dimmed; or over the whole pane, standing in for a tab with no claude behind it. */
export type DrawerState = 'closed' | 'over' | 'whole';

/**
 * The one drawer over the terminal area, which the terminal area owns and what it holds is drawn in: the history, and the Editor while it is not docked.
 * Over a live claude it slides in from the right over about two-thirds of the pane, never narrower than 560px, and claude stays in view on the left, dimmed under the scrim, at its real size, so it never redraws; a press on the scrim is the way back, and goes on to what lies under it, as it would have with no drawer over it.
 * It holds one thing on show at a time; whatever takes it closes what was on show, through that one's own way of closing.
 * While it is open with more than one thing listed, a rail on its left edge (panels/rail.ts) switches between them: a press on the one on show closes the drawer, a press on another shows that one.
 * It is KEPT LAID OUT while closed, and so is all it holds, hidden by visibility and never by display, so what it holds can still be measured, which is how the history's bar places its marks.
 * Its full-screen buttons, one in the head of each thing it holds, put it over the whole window as a panel's full screen does: it covers the whole terminal area, which `fillWindow` puts full screen, until a button is pressed again, the drawer closes, or the terminal area stops filling the window (`endFull`).
 */
export class Drawer {
  /** The drawer itself, which what it holds goes into. */
  readonly frame = element('div', 'drawer');
  /** What dims claude beside it while it is over a live claude; it goes into the terminal area just before `frame`. */
  readonly scrim = element('div', 'drawer-scrim');
  private readonly rail = railStrip('vertical', 'start');
  /** What the rail last drew, to draw it again only when that changes; empty while it is not shown. */
  private drawnRail = '';
  private state: DrawerState = 'closed';
  /** What it holds, each as its rail lists it and with how it opens and closes. */
  private readonly held = new Map<HTMLElement, DrawerEntry>();
  /** What is on show in it, or was last; null before anything was. */
  private onShow: HTMLElement | null = null;
  /** What lies under the pointer beneath the scrim, which the pointer's moves over the scrim are handed to; null while the pointer is off the scrim. */
  private beneath: Element | null = null;
  /** Every full-screen button handed out, each in the head of what it is for, drawn as the drawer stands. */
  private readonly fullScreenButtons = new Set<HTMLButtonElement>();
  /** Whether it stands over the whole window. */
  private full = false;
  /** What it covers while it stands over the whole window: the whole terminal area, its tab bar and the history's bar included, which stay laid out beneath it. */
  private cover: HTMLElement | null = null;
  private readonly coverResized = new ResizeObserver(() => this.fitOverCover());

  /** `fillWindow` puts the terminal area full screen for true, and gives back what it took for false. */
  constructor(private readonly fillWindow: (on: boolean) => void) {
    // A press on the rail leaves the keys where they were, so what it closes gives them back to claude as its own way of closing does.
    this.rail.addEventListener('mousedown', (event) => event.preventDefault());
    // The pointer's moves go on to what lies beneath, so a link there is lit and ready by the time it is pressed: a file path is only known to be one once the app has looked it up.
    this.scrim.addEventListener('mousemove', (event) => {
      const under = this.under(event);
      if (under !== this.beneath) leave(this.beneath, under, event);
      this.beneath = under;
      under?.dispatchEvent(new MouseEvent('mousemove', pointerOf(event)));
    });
    this.scrim.addEventListener('mouseleave', (event) => {
      leave(this.beneath, event.relatedTarget instanceof Element ? event.relatedTarget : null, event);
      this.beneath = null;
    });
    this.scrim.addEventListener('mousedown', (event) => {
      event.preventDefault();
      if (this.onShow) this.held.get(this.onShow)?.close(false);
      this.beneath = null;
      passOn(event);
    });
  }

  /** What lies under the pointer beneath the scrim, found with the scrim stepped out of the pointer's way for the moment it takes. */
  private under(event: MouseEvent): Element | null {
    this.scrim.style.pointerEvents = 'none';
    const under = document.elementFromPoint(event.clientX, event.clientY);
    this.scrim.style.pointerEvents = '';
    return under;
  }

  /** Hold `el`, laid out and out of sight until it is shown, and listed on the rail as `entry` says; holding it again takes the new `entry`. */
  hold(el: HTMLElement, entry: DrawerEntry): void {
    el.classList.add('drawer-content');
    this.held.set(el, entry);
    if (el.parentElement !== this.frame) this.frame.append(el);
    this.relist();
  }

  /** Draw the rail again, for what it lists or a count that changed: shown while the drawer is open with more than one thing listed. */
  relist(): void {
    const listed = [...this.held].filter(([, entry]) => entry.listed?.() ?? true).map(([el, entry]) => ({ el, entry, count: entry.count() }));
    const railed = this.state !== 'closed' && listed.length > 1;
    this.frame.classList.toggle('railed', railed);
    // In the drawer only while it is shown, so a closed drawer adds no rail to the window.
    if (!railed) {
      this.rail.remove();
      this.drawnRail = '';
      return;
    }
    // Drawn again only when what it says changed: the history asks on every redraw while claude prints, and an icon replaced under a press loses its click.
    const drawn = JSON.stringify(listed.map(({ el, entry, count }) => [entry.label, count, el === this.onShow]));
    if (drawn !== this.drawnRail) {
      this.drawnRail = drawn;
      this.rail.replaceChildren(...listed.map(({ el, entry, count }) => this.railItem(el === this.onShow, entry, count)));
    }
    if (!this.rail.isConnected) this.frame.prepend(this.rail);
  }

  private railItem(onShow: boolean, entry: DrawerEntry, count: number | null): HTMLButtonElement {
    // One label for the tooltip and a screen reader, the count said whole, as a panel group's rail says it.
    const named = count === null ? entry.label : `${entry.label} · ${count}`;
    const item = railItem({
      icon: iconSvg(entry.icon),
      label: onShow ? `${named} — click to close` : named,
      onShow,
      putsAway: true,
      press: () => (onShow ? entry.close(false) : entry.open()),
    });
    const shownCount = railCount();
    showRailCount(shownCount, count);
    item.append(shownCount);
    return item;
  }

  /** Let go of `el`, closing the drawer first while it is what is on show, and taking it out, so it can be placed elsewhere. */
  release(el: HTMLElement): void {
    if (!this.held.has(el)) return;
    this.set(el, 'closed');
    this.held.delete(el);
    el.classList.remove('drawer-content', 'on');
    if (el.parentElement === this.frame) el.remove();
    if (this.onShow === el) this.onShow = null;
    this.relist();
  }

  /** Stand as `state` for `el`: show it so, or, closed, close the drawer when `el` is the one on show; closing anything else changes nothing. */
  set(el: HTMLElement, state: DrawerState): void {
    if (state === 'closed') {
      if (el === this.onShow) this.place('closed');
      this.relist();
      return;
    }
    const before = this.onShow;
    if (before !== el) {
      this.onShow = el;
      for (const held of this.held.keys()) held.classList.toggle('on', held === el);
      // What was on show closes its own way, after the drawer is already the newcomer's, so its closing does not close the drawer.
      if (before && this.state !== 'closed') this.held.get(before)?.close(true);
    }
    this.place(state);
    this.relist();
  }

  /** A full-screen button for the head of something it holds, which that head places, drawn as the drawer stands from here on. */
  fullScreenButton(): HTMLButtonElement {
    const button = fullScreenButton(BACK_TO_THE_DRAWER);
    button.classList.add('compact');
    button.addEventListener('click', () => this.setFull(!this.full));
    drawFullScreenButton(button, this.full, BACK_TO_THE_DRAWER);
    this.fullScreenButtons.add(button);
    return button;
  }

  /** Cover `el` while it stands over the whole window: the terminal area, which fills the window then. */
  coverWhenFull(el: HTMLElement): void {
    this.cover = el;
  }

  /** Stop standing over the whole window, for the terminal area no longer filling it, such as for another panel brought into view. */
  endFull(): void {
    this.setFull(false);
  }

  private setFull(on: boolean): void {
    if (on === this.full || (on && this.state === 'closed')) return;
    this.full = on;
    this.fillWindow(on);
    this.draw();
  }

  private place(state: DrawerState): void {
    if (state === this.state) return;
    const wasWhole = this.looksWhole();
    this.state = state;
    // Closing ends the full screen, as a panel with nothing left to show gives the layout back.
    if (state === 'closed' && this.full) {
      this.full = false;
      this.fillWindow(false);
    }
    // Hidden before it stops standing over the whole pane or window, so closing it from there does not slide a drawer out; reading its style makes the browser take the hiding first, where it would otherwise take both changes at once and slide.
    if (wasWhole && !this.looksWhole()) {
      this.frame.classList.remove('shown');
      getComputedStyle(this.frame).getPropertyValue('visibility');
    }
    this.draw();
  }

  /** Whether it stands over all it can cover, the whole pane for a cold tab or the whole window, rather than beside claude. */
  private looksWhole(): boolean {
    return this.state === 'whole' || (this.full && this.state !== 'closed');
  }

  private draw(): void {
    this.frame.classList.toggle('whole', this.looksWhole());
    this.frame.classList.toggle('full', this.full);
    this.frame.classList.toggle('shown', this.state !== 'closed');
    this.scrim.classList.toggle('shown', this.state === 'over' && !this.full);
    this.frame.parentElement?.classList.toggle('drawer-full', this.full);
    for (const button of this.fullScreenButtons) drawFullScreenButton(button, this.full, BACK_TO_THE_DRAWER);
    this.fitOverCover();
  }

  /** Over the whole window, reach out from the pane it sits in to the edges of `cover`, measured again whenever either changes size; else back in the pane. */
  private fitOverCover(): void {
    const pane = this.frame.parentElement;
    if (!this.full || !this.cover || !pane) {
      this.coverResized.disconnect();
      this.frame.style.inset = '';
      return;
    }
    this.coverResized.observe(this.cover);
    this.coverResized.observe(pane);
    const outer = this.cover.getBoundingClientRect();
    const inner = pane.getBoundingClientRect();
    this.frame.style.inset = `${outer.top - inner.top}px ${inner.right - outer.right}px ${inner.bottom - outer.bottom}px ${outer.left - inner.left}px`;
  }
}

/**
 * Hand a press the scrim took to what lies under the pointer once the scrim is out of the way: the pointer reaching it, for a press with no move before it, then the press, so a link there opens and a selection starts.
 * The press's mousedown has already gone to the scrim, so it is sent again; the rest of the press needs no help, since xterm follows a selection and a mouse report on the whole document, and the mouseup lands on xterm itself once the scrim no longer takes the pointer.
 */
function passOn(press: MouseEvent): void {
  const under = document.elementFromPoint(press.clientX, press.clientY);
  if (!under) return;
  under.dispatchEvent(new MouseEvent('mousemove', { ...pointerOf(press), buttons: 0 }));
  under.dispatchEvent(new MouseEvent('mousedown', pointerOf(press)));
}

/** Tell `from` and each of its ancestors that does not hold `to` that the pointer left it, as the browser does, so a link lit beneath the scrim goes out. */
function leave(from: Element | null, to: Element | null, event: MouseEvent): void {
  for (let el = from; el && !el.contains(to); el = el.parentElement) el.dispatchEvent(new MouseEvent('mouseleave', { ...pointerOf(event), bubbles: false, relatedTarget: to }));
}

function pointerOf(press: MouseEvent): MouseEventInit {
  const { clientX, clientY, screenX, screenY, button, buttons, altKey, ctrlKey, metaKey, shiftKey, detail } = press;
  return { bubbles: true, cancelable: true, composed: true, view: window, clientX, clientY, screenX, screenY, button, buttons, altKey, ctrlKey, metaKey, shiftKey, detail };
}
