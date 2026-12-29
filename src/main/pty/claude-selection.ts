/** One mouse event as the terminal reports it (SGR, `CSI < button ; column ; row M`, or `m` for a release). */
const MOUSE = /\x1b\[<(\d+);(\d+);(\d+)([Mm])/g; // eslint-disable-line no-control-regex -- the escape is what a report starts with

/**
 * Input that takes claude's selection away: a typed key or a control key, an arrow, and a paste (all measured).
 * Anything else that starts with an escape is taken to leave it: Esc and the terminal's reports of its focus do (measured), and its answers to what claude asks it are no keys at all.
 */
const CLEARS = /^(?:[^\x1b]|\x1b(?:\[|O)[A-D]|\x1b\[200~)/; // eslint-disable-line no-control-regex -- the escape is what tells a key's sequence from a typed character

/** The parts of a mouse report's button number: which button, and whether it is a movement or the wheel. */
const BUTTON = 3;
const LEFT = 0;
const NO_BUTTON = 3;
const MOVED = 32;
const WHEEL = 64;

/** How soon a second click in the same place makes a double one, which selects a word. */
const DOUBLE_CLICK_MS = 600;

/**
 * Whether text stands selected in claude's own screen, worked out from the input it was sent.
 * In fullscreen mode claude has the mouse and draws the selection itself, so xterm knows of none, and nothing claude sends says when one goes.
 * A drag or a double click with the left button selects, over blank space too, and the selection stands after the release, through claude's output and the end of its turn (all measured on claude 2.1.358, 2026-12-29).
 */
export class ClaudeSelection {
  private selected = false;
  private lastPress: { cell: string; at: number } | null = null;

  /** Whether something is selected, as far as the input so far tells. */
  get stands(): boolean {
    return this.selected;
  }

  /** Take in `data`, sent to claude at `now`. */
  sent(data: string, now: number): void {
    const reports = [...data.matchAll(MOUSE)];
    if (reports.length === 0) {
      if (CLEARS.test(data)) this.selected = false;
      return;
    }
    for (const [, code, column, row, end] of reports) {
      if (end === 'M') this.mouse(Number(code), `${column};${row}`, now);
    }
  }

  private mouse(code: number, cell: string, now: number): void {
    if (code & WHEEL) return;
    const button = code & BUTTON;
    if (code & MOVED) {
      if (button === LEFT) this.selected = true;
      return;
    }
    if (button === NO_BUTTON) return;
    const last = this.lastPress;
    this.lastPress = button === LEFT ? { cell, at: now } : null;
    this.selected = this.lastPress !== null && last?.cell === cell && now - last.at <= DOUBLE_CLICK_MS;
  }
}
