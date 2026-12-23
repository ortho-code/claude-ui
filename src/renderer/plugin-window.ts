// A plugin's window of its own (src/main/plugins/windows.ts): that plugin's window code, with the plugins it requires, and nothing else, bundled apart from the main window's renderer.ts, with what every module draws with first.
import './base.css';
// The app's colours of code by its kind, public tokens a plugin draws with too.
import './ui/syntax.css';
// The app's components a plugin draws by their class names, as the main window has them.
import './ui/pill.css';
import './ui/decisive-button.css';
import './ui/tone.css';
// Every component `look` hands a plugin's window code comes with its stylesheet through `look`'s own imports below.
import './ui/menu';
import { element } from './ui/dom';
import { installTooltips } from './ui/tooltip';
import { askPlatform } from './ui/platform';
import type { TerminalArea } from './panels/plugins/api';
import { loaded, onPluginProblems, pluginProblemsNow, startPluginWindows } from './panels/plugins/loader';
import { look } from './panels/plugins/look';
import { listenForWindows } from './panels/plugins/windows';

installTooltips();
// Whether a path's menu offers its Windows form (copy-path.ts).
void askPlatform();

/** A window of a plugin's own has no terminal area: a plugin's code asking for its drawer, its transcript reader, a tab or a link opened as its terminal does there is told so. */
const noArea = (): never => {
  throw new Error("a plugin's window of its own has no terminal area");
};
const NO_TERMINAL_AREA: TerminalArea = { pressLeave: noArea, closeTabs: noArea, holdInDrawer: noArea, showInDrawer: noArea, hideFromDrawer: noArea, releaseFromDrawer: noArea, drawerFullScreenButton: noArea, bringIntoView: noArea, registerTranscriptReader: noArea, showSessionTab: noArea, stopTabs: noArea, openNewSession: noArea, revealGroup: noArea, openLink: noArea, openSession: noArea, showInList: noArea, revealProject: noArea, sessionMenu: noArea, pressLeaveButton: noArea, setBars: noArea, typing: () => false, quitting: () => false, holdRuns: noArea, returnTo: noArea };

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
  startPluginWindows(NO_TERMINAL_AREA, look, { self: self.id, data: self.data });
  if (!(await loaded(self.plugin))) {
    drawNotes();
    if (pluginProblemsNow().length === 0) notes.append(note(`${self.plugin} has no window code in force.`));
  }
})();
