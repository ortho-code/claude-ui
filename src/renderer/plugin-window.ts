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
import { notesLine } from './panels/headers';
import { followPlugin, loaded, startPluginWindows } from './panels/plugins/loader';
import { look } from './panels/plugins/look';
import { onPluginProblems, pluginProblemsNow } from './panels/plugins/problems';
import { listenForWindows } from './panels/plugins/windows';

installTooltips();
// Whether a path's menu offers its Windows form (copy-path.ts).
void askPlatform();

/** A window of a plugin's own has no terminal area: a plugin's code asking for its drawer, its transcript reader, a tab or a link opened as its terminal does there is told so. */
const noArea = (): never => {
  throw new Error("a plugin's window of its own has no terminal area");
};
const NO_TERMINAL_AREA: TerminalArea = { pressLeave: noArea, closeTabs: noArea, holdInDrawer: noArea, showInDrawer: noArea, hideFromDrawer: noArea, releaseFromDrawer: noArea, drawerFullScreenButton: noArea, bringIntoView: noArea, registerTranscriptReader: noArea, showSessionTab: noArea, stopTabs: noArea, openNewSession: noArea, openWorktreeSession: noArea, forkSession: noArea, finishSessions: noArea, selectProject: noArea, revealGroup: noArea, openLink: noArea, openSession: noArea, showInList: noArea, revealProject: noArea, sessionMenu: noArea, pressLeaveButton: noArea, setBars: noArea, typing: () => false, quitting: () => false, holdRuns: noArea, returnTo: noArea };

/** The line at the window's foot that says what went wrong with the plugin's code here, as the main window says it under its panels. */
const notes = element('div', 'plugin-window-notes');
/** What the line says where nothing is wrong: null, or that the plugin has no window code here, as while it is switched off. */
let without: string | null = null;
const drawNotes = (): void => {
  const said = pluginProblemsNow();
  const problems = said.length === 0 && without !== null ? [without] : said;
  notes.replaceChildren(...(problems.length === 0 ? [] : [notesLine(problems)]));
};

// Heard from the page's start, since main hands over what was sent here right after it says who this window is.
listenForWindows();

void (async () => {
  const self = await window.claudeUi.pluginWindowSelf();
  document.body.append(notes);
  if (!self) {
    notes.append(notesLine(['This window belongs to no plugin.']));
    return;
  }
  onPluginProblems(drawNotes);
  /** Whether the plugin's code is loaded here, said when it is not. */
  const hear = (inForce: boolean): void => {
    without = inForce ? null : `${self.plugin} has no window code in force.`;
    drawNotes();
  };
  // Followed, so it is loaded here again once it comes back into force.
  followPlugin(self.plugin, hear);
  startPluginWindows(NO_TERMINAL_AREA, look, { self: self.id, data: self.data });
  hear(await loaded(self.plugin));
})();
