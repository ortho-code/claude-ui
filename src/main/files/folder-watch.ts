import { watch, type FSWatcher } from 'node:fs';
import { ipcMain, type WebContents } from 'electron';
import { log, fsFailure } from '../logs/log';
import { listFolder } from './folder';

/** How long a folder must stay quiet before its change is told, so a burst of writes, such as an install or a build, is told once. */
const SETTLE_MS = 300;

interface Watched {
  watcher: FSWatcher;
  timer: ReturnType<typeof setTimeout> | null;
}

/** Who wants folders watched: a window, and a panel in it. */
interface Client {
  sender: WebContents;
  dirs: ReadonlySet<string>;
}

/**
 * The folders each panel of each window wants watched, one watch per folder however many ask, each looking at the folder's own entries and not below them.
 * A change is told to every window wanting that folder once it has stayed quiet for `SETTLE_MS`; a window that goes away stops wanting its folders.
 */
export class FolderWatches {
  private readonly watched = new Map<string, Watched>();
  private readonly clients = new Map<string, Client>();
  /** The windows whose going away is listened for, by id. */
  private readonly senders = new Set<number>();

  /** Watch `dirs` for panel `owner` of the window `sender`, in place of what it wanted before; none stops its watching. */
  set(sender: WebContents, owner: string, dirs: readonly string[]): void {
    const key = `${sender.id}\n${owner}`;
    if (!this.senders.has(sender.id)) {
      this.senders.add(sender.id);
      sender.once('destroyed', () => this.dropSender(sender.id));
    }
    if (dirs.length) this.clients.set(key, { sender, dirs: new Set(dirs) });
    else this.clients.delete(key);
    this.sweep();
  }

  private dropSender(id: number): void {
    this.senders.delete(id);
    for (const [key, client] of this.clients) if (client.sender.id === id) this.clients.delete(key);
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
      const failure = fsFailure(error);
      if (failure) log('warn', 'watch', `cannot watch ${dir}: ${failure}`);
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
      for (const client of new Set(this.clients.values())) if (client.dirs.has(dir) && !client.sender.isDestroyed()) client.sender.send('files:folderChanged', dir);
    }, SETTLE_MS);
  }
}

export function registerFolderIpc(): void {
  const watches = new FolderWatches();
  ipcMain.handle('files:listFolder', (_event, dir: string, inIgnored: boolean) => listFolder(dir, inIgnored));
  ipcMain.on('files:watchFolders', (event, owner: string, dirs: string[]) => watches.set(event.sender, owner, dirs));
}
