import type { TouchedFile } from '../../../../shared/diff/types';
import type { FileRef } from '../../../../shared/editor/refs';
import type { MenuItem } from '../../../ui/menu';
import type { Tone } from '../../../ui/tone';
import { span, type ListedFile, type ListSection, type Placed } from './files';
import type { ListedScope } from './listed-scope';
import { sessionNote } from './notes';
import { sessionGroups, type SessionGroup } from './session-groups';

/**
 * THIS SESSION: the files the session on show read or changed with claude's file tools, its subagents' included, as main reads them from the transcripts, grouped by the Explorer's checkouts, the session's scratchpad and every other folder (`sessionGroups`).
 * A changed file wears the letter Changed gives it, A for one the session created, M for one it found there, D for one no longer on disk; a file only read has no letter, reads quieter and ends in "read", on disk or not.
 */

/** The letter and tone a file's row leads with, by what the session did to it. */
const MARK: Record<'created' | 'edited' | 'gone', { letter: string; tone: Tone }> = {
  created: { letter: 'A', tone: 'positive' },
  edited: { letter: 'M', tone: 'attention' },
  gone: { letter: 'D', tone: 'danger' },
};

export class SessionScope implements ListedScope {
  /** What the latest read found, and for which session; none before it. */
  private touched: readonly TouchedFile[] = [];
  private session = '';
  private groups: SessionGroup[] = [];
  /** Why main could not say what the session touched; null otherwise. */
  private why: string | null = null;
  private readHidden = false;

  /** Ask main what session `session` touched; nothing for no session. */
  static read(session: string): Promise<TouchedFile[]> {
    return session ? window.claudeUi.sessionTouched(session) : Promise.resolve([]);
  }

  /** Keep what a read found for session `session`, or why main could not say. */
  keep(session: string, found: readonly TouchedFile[] | string): void {
    this.session = session;
    this.why = typeof found === 'string' ? found : null;
    this.touched = typeof found === 'string' ? [] : found;
  }

  /** Forget the files kept, while a read is under way, keeping why the last read failed until the next one says. */
  clear(): void {
    this.session = '';
    this.touched = [];
  }

  /** Why main could not say what the session touched; null otherwise. */
  failure(): string | null {
    return this.why;
  }

  /** Group the files kept, those only read left out with `readHidden`, under `checkouts`, the Explorer's roots. */
  arrange(checkouts: readonly { path: string; name: string }[], readHidden: boolean): void {
    this.readHidden = readHidden;
    this.groups = sessionGroups(readHidden ? this.touched.filter((file) => file.wrote !== null) : this.touched, checkouts, this.session);
  }

  /** Whether the session touched any file, read or changed, whether or not those only read are listed. */
  any(): boolean {
    return this.touched.length > 0;
  }

  /** How many files the session changed, which the panel counts, rather than those it only read. */
  count(): number {
    return this.touched.filter((file) => file.wrote !== null).length;
  }

  note(): string {
    return sessionNote({ failure: this.why, any: this.any(), readHidden: this.readHidden, changed: this.count() });
  }

  sections(): ListSection[] {
    return this.groups.map((group) => ({
      path: group.path,
      name: group.name,
      folded: false,
      quiet: false,
      marks: [],
      trail: [document.createTextNode(String(group.files.length))],
      kebab: null,
      files: group.files.map(({ path, touched }) => listed(path, touched)),
    }));
  }

  /** Where each group is, with how many files it lists, for the toolbar's jump. */
  jumps(reveal: (path: string) => void): MenuItem[] {
    return this.groups.map((group) => ({ label: group.name, count: group.files.length, onSelect: () => reveal(group.path) }));
  }

  /** What the row of the group at `path` calls it; undefined for no group there. */
  nameOf(path: string): string | undefined {
    return this.groups.find((group) => group.path === path)?.name;
  }

  /** Any file it lists, a checkout's or one outside git. */
  placed(shown: FileRef | undefined): Placed | null {
    const file = filePathOf(shown);
    if (file === null) return null;
    const group = this.groups.find((each) => each.files.some((listed) => joined(each.path, listed.path) === file));
    return group ? { root: group.path, path: file.slice(group.path === '/' ? 1 : group.path.length + 1) } : null;
  }
}

/** A file's absolute path, from the folder of its group and its path there. */
export const joined = (folder: string, path: string): string => (folder === '/' ? `/${path}` : `${folder}/${path}`);

/** The absolute path of the file an Editor tab shows, a checkout's or one outside git; null for an artifact or no tab. */
export function filePathOf(shown: FileRef | undefined): string | null {
  return shown?.kind === 'checkout' ? joined(shown.root, shown.file.path) : shown?.kind === 'session' ? shown.path : null;
}

function listed(path: string, touched: TouchedFile): ListedFile {
  // A file only read stays one, gone or not: it is left out with the others only read, and its tooltip says it is gone.
  const mark = touched.wrote === null ? null : touched.gone ? MARK.gone : MARK[touched.wrote];
  return {
    path,
    letter: mark?.letter ?? '',
    tone: mark?.tone ?? 'normal',
    quiet: mark === null,
    trail: () => (mark === null ? [span('explorer-read', 'read')] : []),
    tooltip: touched.gone ? `${touched.path}, no longer on disk` : touched.path,
  };
}
