import type { FileRef } from '../../../../shared/editor/refs';
import type { MenuItem } from '../../../ui/menu';
import type { ListSection, Placed } from './files';

/** What one of the Explorer's scopes lists, as the panel draws it after a read, a pick or a press: its sections, its count, the note under its list, where the jump goes, and which of its rows the Editor shows. */
export interface ListedScope {
  sections(): ListSection[];
  /** The panel's count; null for none. */
  count(): number | null;
  /** What the note under the list says; empty for nothing. */
  note(): string;
  /** Why the scope could not list what it lists, which marks the panel failed; null otherwise. */
  failure(): string | null;
  /** Where the toolbar's jump goes, `reveal` bringing a root to the top of the list. */
  jumps(reveal: (root: string) => void): MenuItem[];
  /** What the row of the root at `path` calls it; undefined for no root there. */
  nameOf(path: string): string | undefined;
  /** The row of the file `shown` opens, the Editor's tab on show; null where the scope does not list it. */
  placed(shown: FileRef | undefined): Placed | null;
}
