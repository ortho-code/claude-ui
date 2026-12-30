import type { TouchedFile } from '@ortho-code/claude-ui-plugin-kit/app';

/** Why a folder holds a group of This session: one of the Explorer's checkouts, the session's scratchpad, or any other folder. */
export type SessionGroupKind = 'checkout' | 'scratchpad' | 'folder';

/** A folder This session lists files under, and those files, each by its path from that folder. */
export interface SessionGroup {
  path: string;
  name: string;
  kind: SessionGroupKind;
  files: { path: string; touched: TouchedFile }[];
}

/** What the scratchpad's group is called: the folder is Claude Code's, one per session. */
const SCRATCHPAD = 'Scratchpad';

/**
 * The groups `touched` falls into, each group's files by path, the groups in their order: each of `checkouts` that holds a file, in the order given, a file going to the deepest that holds it; then the scratchpad of session `session`, the folder named `scratchpad` inside a folder named for the session; then every other folder holding a file, by path, a folder inside another listed as part of it.
 * `checkouts` are the Explorer's roots, each by its path and what its row calls it.
 */
export function sessionGroups(touched: readonly TouchedFile[], checkouts: readonly { path: string; name: string }[], session: string): SessionGroup[] {
  const groups = new Map<string, SessionGroup>();
  const into = (path: string, name: string, kind: SessionGroupKind, file: TouchedFile): void => {
    const group = groups.get(path) ?? { path, name, kind, files: [] };
    groups.set(path, group);
    group.files.push({ path: file.path.slice(path === '/' ? 1 : path.length + 1), touched: file });
  };
  const elsewhere: TouchedFile[] = [];
  const scratchpad = `/${session}/scratchpad/`;
  for (const file of touched) {
    const checkout = checkouts.filter((each) => within(file.path, each.path)).reduce<{ path: string; name: string } | null>((deepest, each) => (!deepest || each.path.length > deepest.path.length ? each : deepest), null);
    const pad = session ? file.path.indexOf(scratchpad) : -1;
    if (checkout) into(checkout.path, checkout.name, 'checkout', file);
    else if (pad >= 0) into(file.path.slice(0, pad + scratchpad.length - 1), SCRATCHPAD, 'scratchpad', file);
    else elsewhere.push(file);
  }
  const folders = outermost(elsewhere.map((file) => file.path.slice(0, file.path.lastIndexOf('/')) || '/'));
  for (const file of elsewhere) {
    const folder = folders.find((each) => within(file.path, each))!;
    into(folder, folder, 'folder', file);
  }
  const order = (group: SessionGroup): number => (group.kind === 'checkout' ? checkouts.findIndex((each) => each.path === group.path) : group.kind === 'scratchpad' ? checkouts.length : checkouts.length + 1);
  for (const group of groups.values()) group.files.sort((a, b) => a.path.localeCompare(b.path));
  return [...groups.values()].sort((a, b) => order(a) - order(b) || a.path.localeCompare(b.path));
}

/** Whether `path` is inside the folder `folder`. */
const within = (path: string, folder: string): boolean => path.startsWith(folder === '/' ? '/' : `${folder}/`);

/** The folders of `folders` that no other of them holds, once each. */
function outermost(folders: readonly string[]): string[] {
  const unique = [...new Set(folders)].sort((a, b) => a.length - b.length);
  return unique.filter((folder, at) => !unique.slice(0, at).some((outer) => within(folder, outer)));
}
