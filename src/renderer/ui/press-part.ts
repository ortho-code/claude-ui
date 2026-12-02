import './press-part.css';

/** What a mark inside a part wears when it only informs: a press on it does nothing, rather than being the part's. */
const INFORMS = 'informs';

/** How far the pointer may move while the button is down for the press to still count as one rather than a drag; a press that wanders a pixel or two is a press. */
const DRAG_PX = 4;

/**
 * The part of a row or a tab that a press acts on, `part`, holding `title` or, on a tab, being it: the title underlines while the pointer is on this part outside its marks, and only a press here calls `onPress`.
 * A press does nothing when it lands on a mark that only informs (`informsOnly`), or when the pointer was dragged while down and left text selected inside the part, so a drag across the title selects its words; a Shift+press, which extends a selection without moving, still acts.
 * A part with nothing to do for a while wears `still`, which drops the underline and the pointer.
 */
export function pressPart(part: HTMLElement, title: HTMLElement, onPress: (event: MouseEvent) => void): void {
  part.classList.add('press-part');
  title.classList.add('press-title');
  let down: { x: number; y: number } | null = null;
  part.addEventListener('mousedown', (event) => {
    down = { x: event.clientX, y: event.clientY };
  });
  part.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest(`.${INFORMS}`)) return;
    const dragged = down !== null && Math.hypot(event.clientX - down.x, event.clientY - down.y) > DRAG_PX;
    if (dragged && selectsIn(part)) return;
    onPress(event);
  });
}

/** Mark `mark`, inside a part, as one that only informs, or as one that acts again; a mark that acts takes its own press. */
export function informsOnly(mark: HTMLElement, informs = true): void {
  mark.classList.toggle(INFORMS, informs);
}

/** Whether a selection that is not empty lies in `part`. */
function selectsIn(part: HTMLElement): boolean {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed) return false;
  return part.contains(selection.anchorNode) || part.contains(selection.focusNode);
}
