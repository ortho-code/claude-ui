import { cssName } from '../../../shared/plugins/full-names';
import { pluginIcon } from '../../links/plugin-reading';
import { iconMark, showIconMark } from '../../ui/icon-mark';
import { placeChildren } from '../../ui/keyed';
import type { SessionSurface } from '../contract';
import type { MarkPlace } from './app-api';
import { marksOf } from './session-marks';
import './marks-drawn.css';

/**
 * THE PLUGINS' MARKS AS A SURFACE DRAWS THEM, one implementation for the session list's row, a panel's row naming a session and its tab: each mark an icon with its words on hover, pressable where its plugin gives a press, classed by its full name as a kind's mark is, `<vendor>--<name>--<id>-badge`, and an icon button where the row draws it at its end.
 */

/** The mark of an icon button, as `.icon-btn`'s standard box holds it: 24x20 around a 14px mark (base.css). */
const BUTTON_ICON_SIZE = 14;

/**
 * Which marks a surface's place draws: `line`, those the session list's row draws on the line under its title, `end`, those it draws as buttons at its end, and `all` for a surface that draws every mark in one place, a tab and a panel's row.
 */
export type SlotTakes = MarkPlace | 'all';

/** A surface's place for the plugins' marks, which of them it takes, and each mark's element in it by full name, with its press and icon as last drawn. */
export interface MarksSlot {
  el: HTMLElement;
  takes: SlotTakes;
  marks: Map<string, { el: HTMLElement; press: (() => void) | undefined; icon: string }>;
}

/** An empty place for the marks `takes` names, laid out as the surface's own marks are around it. */
export function marksSlot(className: string, takes: SlotTakes = 'all'): MarksSlot {
  const el = document.createElement('span');
  el.className = `plugin-marks ${className}`;
  return { el, takes, marks: new Map() };
}

/** One mark's element, a button at a row's end and a wordless mark elsewhere, which presses through to what its last draw said, its own press and not the row's or the tab's. */
function markEl(slot: MarksSlot, name: string): HTMLElement {
  const className = `plugin-mark ${cssName(name)}-badge`;
  const el = slot.takes === 'end' ? Object.assign(document.createElement('button'), { type: 'button', className: `icon-btn ${className}` }) : iconMark(className, '');
  el.addEventListener('click', (event) => {
    const press = slot.marks.get(name)?.press;
    if (press === undefined) return;
    event.stopPropagation();
    press();
  });
  return el;
}

/** Draw in `slot` what each plugin's mark it takes says of session `session` on `surface`, by full name, but those `hides` names; answers whether any shows. */
export function showMarks(slot: MarksSlot, session: string, surface: SessionSurface, hides: readonly string[] = []): boolean {
  const shown = marksOf(session, surface).filter(({ name, at, said }) => said.mark !== null && !hides.includes(name) && at !== 'edge' && (slot.takes === 'all' || slot.takes === at));
  const els = shown.map(({ name, icon, said }) => {
    const held = slot.marks.get(name) ?? { el: markEl(slot, name), press: undefined, icon: '' };
    held.press = said.mark?.press;
    const drawn = said.mark?.icon ?? icon;
    if (drawn !== held.icon) {
      held.el.innerHTML = pluginIcon(drawn, slot.takes === 'end' ? BUTTON_ICON_SIZE : undefined);
      held.icon = drawn;
    }
    held.el.classList.toggle('pressable', held.press !== undefined);
    held.el.classList.toggle('informs', held.press === undefined);
    showIconMark(held.el, said.mark?.tooltip ?? null);
    slot.marks.set(name, held);
    return held.el;
  });
  for (const [name] of slot.marks) if (!shown.some((each) => each.name === name)) slot.marks.delete(name);
  placeChildren(slot.el, els);
  return els.length > 0;
}

/** Whether a plugin's mark drawn as the edge of session `session`'s row in the list says something of it now, but one `hides` names. */
export function edgeMarked(session: string, hides: readonly string[] = []): boolean {
  return marksOf(session, 'row').some(({ name, at, said }) => at === 'edge' && said.mark !== null && !hides.includes(name));
}

/** Draw no mark in `slot`. */
export function clearMarks(slot: MarksSlot): void {
  slot.marks.clear();
  slot.el.replaceChildren();
}

/** The lines the plugins' marks add to session `session`'s row tooltip, by full name. */
export const tooltipLines = (session: string): string[] => marksOf(session, 'row').flatMap(({ said }) => (said.tooltipLine ? [said.tooltipLine] : []));

/** The lines the plugins' marks add to session `session`'s states on its row, by full name. */
export const stateLines = (session: string): string[] => marksOf(session, 'row').flatMap(({ said }) => (said.stateLine ? [said.stateLine] : []));

/** The lines the plugins' marks add to session `session`'s menu header on `surface`, by full name. */
export const headerLines = (session: string, surface: SessionSurface): string[] => marksOf(session, surface).flatMap(({ said }) => (said.headerLine ? [said.headerLine] : []));
