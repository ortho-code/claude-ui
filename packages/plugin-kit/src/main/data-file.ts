import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { inTurn } from '../../../../src/main/files/queue';
import { log } from '../../../../src/main/logs/log';
import { writeFileAtomic } from '../../../../src/main/files/atomic';

/**
 * A FILE OF A PLUGIN'S OWN in its data folder, as JSON: read as `parse` reads it, and written whole, one write at a time.
 * A file that cannot be read, as one not there yet, reads as `parse(undefined)`; one that does not parse is said in the app's log under `scope` and read the same way, so the plugin goes on with its defaults.
 */
export class DataFile<T> {
  private file = '';

  constructor(
    private readonly name: string,
    private readonly parse: (raw: unknown) => T,
    private readonly scope: string,
  ) {}

  /** Keep it in the data folder `dir`. */
  in(dir: string): void {
    this.file = path.join(dir, this.name);
  }

  read(): Promise<T> {
    return inTurn(this.placed(), () => this.readNow());
  }

  /** Read it, change it with `change`, and write what that answers. */
  change(change: (now: T) => T): Promise<void> {
    return inTurn(this.placed(), async () => writeFileAtomic(this.file, JSON.stringify(change(await this.readNow()))));
  }

  /** Its path; it throws before `in` gave it a folder, rather than read or write beside whatever runs it. */
  private placed(): string {
    if (!this.file) throw new Error(`${this.name} has no folder yet`);
    return this.file;
  }

  private async readNow(): Promise<T> {
    let text: string;
    try {
      text = await fs.readFile(this.file, 'utf8');
    } catch {
      return this.parse(undefined);
    }
    try {
      return this.parse(JSON.parse(text));
    } catch (error) {
      log('warn', this.scope, `${this.file} does not parse, so its defaults are used: ${error instanceof Error ? error.message : String(error)}`);
      return this.parse(undefined);
    }
  }
}
