// A file's own window (src/main/window/editor-windows.ts): the Editor's file view and nothing else, bundled apart from the main window's renderer.ts, with what every module draws with first.
import './base.css';
import './ui/menu';
import { installTooltips } from './ui/tooltip';
import { askPlatform } from './ui/platform';
import { DetachedFileView, noFileNote } from './panels/types/editor/detached';

installTooltips();
// Whether a path's menu offers its Windows form (copy-path.ts).
void askPlatform();

void (async () => {
  const file = await window.claudeUi.detachedFile();
  // Put first, ahead of what the services placed in the page as they loaded, such as the toast's bar.
  document.body.prepend(file ? new DetachedFileView(file).el : noFileNote());
})();
