import { store } from './app';
import { foldsWith } from './folds';

/**
 * The project on show, as choosing a project writes it (`selectProject` in the switcher, which every surface asks for).
 * The store's selection, the project opened if it was folded in the All view, and main told, which keeps it for the next launch.
 */
export function setProjectOnShow(repoRoot: string | null): void {
  store.set({ activeProject: repoRoot, ...(repoRoot ? { folds: foldsWith(store.get(), 'projects', [repoRoot], false) } : {}) });
  window.claudeUi.setActiveProject(repoRoot);
}
