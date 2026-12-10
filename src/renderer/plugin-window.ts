// A plugin's window of its own (src/main/plugins/windows.ts): that plugin's window code, with the plugins it requires, and nothing else, bundled apart from the main window's renderer.ts, with what every module draws with first.
import './base.css';
// The app's colours of code by its kind, public tokens a plugin draws with too.
import './ui/syntax.css';
// The app's components a plugin draws by their class names, as the main window has them.
import './ui/pill.css';
import './ui/decisive-button.css';
import './ui/menu';
import { element } from './ui/dom';
import { installTooltips } from './ui/tooltip';
import { askPlatform } from './ui/platform';
import type { Drawer } from './panels/plugins/api';
import { loaded, onPluginProblems, pluginProblemsNow, startBuiltIn, startPluginWindows } from './panels/plugins/loader';
import { EDITOR, startEditor, stopEditor } from './panels/types/editor/controller';
import { look } from './panels/plugins/look';
import { listenForWindows } from './panels/plugins/windows';

installTooltips();
// Whether a path's menu offers its Windows form (copy-path.ts).
void askPlatform();

/** A window of a plugin's own has no drawer: a plugin's code asking for one there is told so. */
const noDrawer = (): never => {
  throw new Error("a plugin's window of its own has no drawer");
};
const NO_DRAWER: Drawer = { holdInDrawer: noDrawer, showInDrawer: noDrawer, hideFromDrawer: noDrawer, releaseFromDrawer: noDrawer, drawerFullScreenButton: noDrawer, bringIntoView: noDrawer };

/** The line at the window's foot that says what went wrong with the plugin's code here, as the main window says it under its panels. */
const notes = element('div', 'plugin-window-notes');
const note = (text: string): HTMLElement => {
  const line = element('div', 'panel-note');
  line.textContent = text;
  return line;
};
const drawNotes = (): void => notes.replaceChildren(...pluginProblemsNow().map(note));

// Heard from the page's start, since main hands over what was sent here right after it says who this window is.
listenForWindows();

void (async () => {
  const self = await window.claudeUi.pluginWindowSelf();
  document.body.append(notes);
  if (!self) {
    notes.append(note('This window belongs to no plugin.'));
    return;
  }
  onPluginProblems(drawNotes);
  startPluginWindows(NO_DRAWER, look, { self: self.id, data: self.data });
  // The Editor, built into the app, is started as it is in the main window rather than loaded.
  if (self.plugin === EDITOR.name) startBuiltIn(EDITOR, { activate: startEditor, deactivate: stopEditor });
  else if (!(await loaded(self.plugin))) {
    drawNotes();
    if (pluginProblemsNow().length === 0) notes.append(note(`${self.plugin} has no window code in force.`));
  }
})();
