/**
 * The repositories found inside each folder a panel looked in, kept while the Explorer's main code runs, and found again only when asked, since a scan walks every folder below.
 * At most one scan of a folder runs at a time: an ask while one is under way is answered by that one.
 */
export class FoundRepositories {
  private readonly known = new Map<string, string[]>();
  private readonly finding = new Map<string, Promise<void>>();

  /** `scan` finds the repositories inside a folder; `changed` hears a folder whose scan found other repositories than were kept for it. */
  constructor(
    private readonly scan: (dir: string) => Promise<string[]>,
    private readonly changed: (dir: string) => void,
  ) {}

  /** What the last scan of `dir` found; null while none has ended. */
  of(dir: string): string[] | null {
    return this.known.get(dir) ?? null;
  }

  /** Scan `dir`, or wait for the scan of it under way; ends once that scan has, and one that throws keeps what was found before. */
  find(dir: string): Promise<void> {
    const running = this.finding.get(dir);
    if (running) return running;
    const scan = this.rescan(dir).finally(() => this.finding.delete(dir));
    this.finding.set(dir, scan);
    return scan;
  }

  private async rescan(dir: string): Promise<void> {
    let found: string[];
    try {
      found = await this.scan(dir);
    } catch {
      // Kept as it was: the next ask scans again.
      return;
    }
    const before = this.known.get(dir) ?? [];
    this.known.set(dir, found);
    if (found.length !== before.length || found.some((path, at) => path !== before[at])) this.changed(dir);
  }
}
