import { cssName } from '../../../shared/plugins/full-names';
import { pluginIcon } from '../../links/plugin-reading';
import { iconMark, showIconMark } from '../../ui/icon-mark';
import { placeChildren } from '../../ui/keyed';
import type { SessionSurface } from '../contract';
import { marksOf } from './session-marks';
import './marks-drawn.css';

/**
 * THE PLUGINS' MARKS AS A SURFACE DRAWS THEM, one implementation for the session list's row, a panel's row naming a session and its tab: each mark an icon with its words on hover, pressable where its plugin gives a press, classed by its full name as a kind's mark is, `<vendor>--<name>--<id>-badge`.
 */

/** A surface's place for the plugins' marks, and each mark's element in it by full name, with its press as last drawn. */
export interface MarksSlot {
  el: HTMLElement;
  marks: Map<string, { el: HTMLElement; press: (() => void) | undefined }>;
}

/** An empty place for the marks, laid out as the surface's own marks are around it. */
export function marksSlot(className: string): MarksSlot {
  const el = document.createElement('span');
  el.className = `plugin-marks ${className}`;
  return { el, marks: new Map() };
}

/** One mark's element, which presses through to what its last draw said, its own press and not the row's or the tab's. */
function markEl(slot: MarksSlot, name: string, icon: string): HTMLElement {
  const el = iconMark(`plugin-mark ${cssName(name)}-badge`, pluginIcon(icon));
  el.addEventListener('click', (event) => {
    const press = slot.marks.get(name)?.press;
    if (press === undefined) return;
    event.stopPropagation();
    press();
  });
  return el;
}

/** Draw in `slot` what each plugin's mark says of session `session` on `surface`, by full name, but those `hides` names; answers whether any shows. */
export function showMarks(slot: MarksSlot, session: string, surface: SessionSurface, hides: readonly string[] = []): boolean {
  const shown = marksOf(session, surface).filter(({ name, said }) => said.mark !== null && !hides.includes(name));
  const els = shown.map(({ name, icon, said }) => {
    const held = slot.marks.get(name) ?? { el: markEl(slot, name, icon), press: undefined };
    held.press = said.mark?.press;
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

/** The lines the plugins' marks add to session `session`'s row tooltip, by full name. */
export const tooltipLines = (session: string): string[] => marksOf(session, 'row').flatMap(({ said }) => (said.tooltipLine ? [said.tooltipLine] : []));

/** The lines the plugins' marks add to session `session`'s menu header on `surface`, by full name. */
export const headerLines = (session: string, surface: SessionSurface): string[] => marksOf(session, surface).flatMap(({ said }) => (said.headerLine ? [said.headerLine] : []));
