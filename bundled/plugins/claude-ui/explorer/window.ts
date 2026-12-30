import type { AppApi } from '@ortho-code/claude-ui-plugin-kit/app';
import { startedWith } from './window/app';
import { ExplorerPanel } from './window/panel';

/** The Explorer's window code, as the window loads a plugin's: started as a panel of its type first mounts, drawing each of them. */
export function activate(app: AppApi): void {
  startedWith(app);
  app.panels.register('explorer', { mount: (slot, host) => new ExplorerPanel(slot, host) });
}
