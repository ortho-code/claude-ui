import { watch, type FSWatcher } from 'node:fs';

/** How long a folder must stay quiet before its change is told, so a burst of writes, such as an install or a build, is told once. */
const SETTLE_MS = 300;

interface Watched {
  watcher: FSWatcher;
  timer: ReturnType<typeof setTimeout> | null;
}

/** Who wants folders watched, and how a change of one is told to it. */
interface Client {
  tell: (dir: string) => void;
  dirs: ReadonlySet<string>;
}

/**
 * The folders each client wants watched, one watch per folder however many ask, each looking at the folder's own entries and not below them.
 * A change is told to every client wanting that folder once it has stayed quiet for `SETTLE_MS`.
 */
export class FolderWatches {
  private readonly watched = new Map<string, Watched>();
  private readonly clients = new Map<string, Client>();

  /** `say` is told each folder that cannot be watched, and why. */
  constructor(private readonly say: (message: string) => void) {}

  /** Watch `dirs` for `client`, in place of what it wanted before, telling it each change with `tell`; none stops its watching. */
  set(client: string, dirs: readonly string[], tell: (dir: string) => void): void {
    if (dirs.length) this.clients.set(client, { tell, dirs: new Set(dirs) });
    else this.clients.delete(client);
    this.sweep();
  }

  /** Watch every folder someone wants and no other. */
  private sweep(): void {
    const wanted = new Set([...this.clients.values()].flatMap((client) => [...client.dirs]));
    for (const dir of [...this.watched.keys()]) if (!wanted.has(dir)) this.stop(dir);
    for (const dir of wanted) if (!this.watched.has(dir)) this.start(dir);
  }

  private start(dir: string): void {
    try {
      const watcher = watch(dir, () => this.changed(dir));
      // A folder that goes away ends its watch here on some platforms; its listing says it is gone at the next read.
      watcher.on('error', () => this.stop(dir));
      this.watched.set(dir, { watcher, timer: null });
    } catch (error) {
      // A folder gone or unreadable says so in its listing; anything else means its changes go unseen until it is listed again.
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') this.say(`cannot watch ${dir}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private stop(dir: string): void {
    const each = this.watched.get(dir);
    if (!each) return;
    each.watcher.close();
    if (each.timer !== null) clearTimeout(each.timer);
    this.watched.delete(dir);
  }

  private changed(dir: string): void {
    const each = this.watched.get(dir);
    if (!each) return;
    if (each.timer !== null) clearTimeout(each.timer);
    each.timer = setTimeout(() => {
      each.timer = null;
      for (const client of new Set(this.clients.values())) if (client.dirs.has(dir)) client.tell(dir);
    }, SETTLE_MS);
  }
}
