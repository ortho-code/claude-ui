/** How long the session on show has to stay as it is before a turn's end reads the list again, so the changes of one moment, its status and what it wrote, are one read. */
const SETTLE_MS = 2_000;

/** The session on show starting or ending a turn, told once its status has changed and then stayed as it is for `SETTLE_MS`: how a turn's end reaches the Explorer while you work beside the session. */
export class TurnEnds {
  /** The status last seen; undefined before the first look, so the first is no change. */
  private status: string | null | undefined;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly settled: () => void) {}

  /** The session on show has `status` now; null for no status or no session. */
  saw(status: string | null): void {
    const was = this.status;
    this.status = status;
    if (was === undefined || was === status) return;
    this.stop();
    this.timer = setTimeout(() => {
      this.timer = null;
      this.settled();
    }, SETTLE_MS);
  }

  stop(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}
