import type { TouchedFile } from '../../../../shared/diff/types';
import type { MenuItem } from '../../../ui/menu';
import type { Tone } from '../../../ui/tone';
import { span, type ListedFile, type ListSection, type Placed } from './files';
import { sessionGroups, type SessionGroup } from './session-groups';

/**
 * THIS SESSION: the files the session on show read or changed with claude's file tools, its subagents' included, as main reads them from the transcripts, grouped by the Explorer's checkouts, the session's scratchpad and every other folder (`sessionGroups`).
 * A changed file wears the letter Changed gives it, A for one the session created, M for one it found there, D for one no longer on disk; a file only read has no letter, reads quieter and ends in "read", on disk or not.
 */

/** What This session never lists, which the top of the scope's menu says, and the list's note while it lists nothing. */
export const SHELL_WRITES = 'A change made through a shell command is not listed.';

/** The letter and tone a file's row leads with, by what the session did to it. */
const MARK: Record<'created' | 'edited' | 'gone', { letter: string; tone: Tone }> = {
  created: { letter: 'A', tone: 'positive' },
  edited: { letter: 'M', tone: 'attention' },
  gone: { letter: 'D', tone: 'danger' },
};

export class SessionScope {
  /** What the latest read found, and for which session; none before it. */
  private touched: readonly TouchedFile[] = [];
  private session = '';
  private groups: SessionGroup[] = [];

  /** Ask main what session `session` touched; nothing for no session. */
  static read(session: string): Promise<TouchedFile[]> {
    return session ? window.claudeUi.sessionTouched(session) : Promise.resolve([]);
  }

  /** Keep what a read found for session `session`. */
  keep(session: string, touched: readonly TouchedFile[]): void {
    this.session = session;
    this.touched = touched;
  }

  /** Group the files kept, those only read left out with `readHidden`, under `checkouts`, the Explorer's roots. */
  arrange(checkouts: readonly { path: string; name: string }[], readHidden: boolean): void {
    this.groups = sessionGroups(readHidden ? this.touched.filter((file) => file.wrote !== null) : this.touched, checkouts, this.session);
  }

  /** Whether the session touched any file, read or changed, whether or not those only read are listed. */
  any(): boolean {
    return this.touched.length > 0;
  }

  /** How many files the session changed, which the panel counts. */
  changed(): number {
    return this.touched.filter((file) => file.wrote !== null).length;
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

  /** A file of the list by its absolute path; null for one it does not list. */
  placed(file: string): Placed | null {
    const group = this.groups.find((each) => each.files.some((listed) => joined(each.path, listed.path) === file));
    return group ? { root: group.path, path: file.slice(group.path === '/' ? 1 : group.path.length + 1) } : null;
  }
}

/** A file's absolute path, from the folder of its group and its path there. */
export const joined = (folder: string, path: string): string => (folder === '/' ? `/${path}` : `${folder}/${path}`);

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
