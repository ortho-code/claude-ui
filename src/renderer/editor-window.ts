// An Editor window of its own (src/main/window/editor-windows.ts): the Editor's tabs and file view and nothing else, bundled apart from the main window's renderer.ts, with what every module draws with first.
import './base.css';
import './ui/menu';
import { installTooltips } from './ui/tooltip';
import { askPlatform } from './ui/platform';
import { DetachedEditor, noFileNote } from './panels/types/editor/detached';

installTooltips();
// Whether a path's menu offers its Windows form (copy-path.ts).
void askPlatform();

void (async () => {
  const file = await window.claudeUi.detachedFile();
  // Put first, ahead of what the services placed in the page as they loaded, such as the toast's bar.
  document.body.prepend(file ? new DetachedEditor(file).el : noFileNote());
})();
