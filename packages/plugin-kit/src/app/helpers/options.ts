import type { OptionDecl } from '../../contract.js';
import type { PanelEntry } from '../../layout.js';

/**
 * The folder a panel runs in, when it is not the context directory itself: one declaration, for every type that takes a `cwd`.
 * Absolute or under `~` is FIXED: there, whatever is selected.
 * Relative is under the context directory, so it follows the project into a subfolder.
 */
export const CWD_OPTION: OptionDecl = { name: 'cwd', kind: 'path', against: 'context', must: 'directory' };

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * An entry's options as written; `{}` when it has none.
 * The layout has already refused an `options` that is not an object.
 */
export function optionsOf(entry: PanelEntry | null): Record<string, unknown> {
  return isObject(entry?.options) ? entry.options : {};
}
