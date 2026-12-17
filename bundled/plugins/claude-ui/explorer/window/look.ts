import type { LookKeyed, LookKit, MenuItem } from '@claude-ui/plugin-kit/app';
import { app } from './app';

/**
 * The app's own components, which the Explorer draws with: `look` of the API it was started with, each under its own name but `keyed`, which builds a `Keyed`, and `worktreeIcon`, which gives `icons.WORKTREE_ICON`, so a module draws with them as with its own functions.
 * Each reaches `look` as it is called, which is after the Explorer started.
 */

const look = (): LookKit => app().look;

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string): HTMLElementTagNameMap[K] {
  return look().element(tag, className);
}
export const placeChildren = (parent: Node, children: readonly Node[]): void => look().placeChildren(parent, children);
export const keyed = <E>(root: (kept: E) => Element, forget?: (kept: E) => void): LookKeyed<E> => new (look().Keyed)<E>(root, forget);
export const openMenu = (anchor: HTMLElement, items: MenuItem[], follow?: () => MenuItem[] | null): void => look().openMenu(anchor, items, follow);
export const kebabButton = (className: string, tooltip: string, items: () => MenuItem[] | null): HTMLButtonElement => look().kebabButton(className, tooltip, items);
export const menuCaret = (): HTMLElement => look().menuCaret();
export const setTooltip = (el: HTMLElement, text: string | null | undefined): void => look().setTooltip(el, text);
export const flash = (el: HTMLElement): void => look().flash(el);
export const mutedText = (words: string): HTMLElement => look().mutedText(words);
export const unavailable = (control: HTMLElement): boolean => look().unavailable(control);
export const wordButton = (className: string): HTMLButtonElement => look().wordButton(className);
export const listCard: LookKit['listCard'] = (modifier) => look().listCard(modifier);
export const setFolded = (caret: HTMLElement, folded: boolean): void => look().setFolded(caret, folded);
export const drawCollapseAll = (button: HTMLButtonElement, allFolded: boolean, reason: string | null): void => look().drawCollapseAll(button, allFolded, reason);
export function runModal<T>(overlay: HTMLElement, escapeValue: T, bind: (finish: (result: T) => void) => (() => void)[]): Promise<T> {
  return look().runModal(overlay, escapeValue, bind);
}
export function listen<K extends keyof HTMLElementEventMap>(el: HTMLElement, type: K, handler: (event: HTMLElementEventMap[K]) => void): () => void {
  return look().listen(el, type, handler);
}
export const layersIcon = (size: number): string => look().icons.layersIcon(size);
export const worktreeIcon = (): string => look().icons.WORKTREE_ICON;
