import type { SettingsView } from '../../../shared/config/settings';
import type { PluginChanges, PluginInSettings, PluginNotInForce } from '../../../shared/plugins/settings';
import { element } from '../../ui/dom';
import { closeInfo, infoButton } from '../../ui/info-popover';
import { setTooltip } from '../../ui/tooltip';
import { lines } from './field';
import { optionRows, pluginsList, resetPluginOptions } from './plugin-options';

/**
 * Settings › Plugins: a block for each plugin, by title, its title, name and version, with what it is behind an i; for one in force Load again where it has window code, what is wrong with that code, and its options (plugin-options.ts), and for one that is not, why.
 */

/** Loads a plugin afresh, answering what is wrong or null, which the start-up gives, since the plugins' code is the panels'. */
let loadAgain: (plugin: string) => Promise<string | null> = () => Promise.resolve(null);
export function tellLoadAgain(load: (plugin: string) => Promise<string | null>): void {
  loadAgain = load;
}

/** What is wrong with a plugin's window code now, a line each, which the start-up gives, since the plugins' code is the panels'. */
let problemsOf: (plugin: string) => string[] = () => [];
export function tellPluginProblems(problems: (plugin: string) => string[]): void {
  problemsOf = problems;
}

/** Whether something is wrong with a plugin the section lists. */
export const hasPluginProblem = (view: SettingsView): boolean => view.pluginsInForce.some(({ name }) => problemsOf(name).length > 0);

/** What Load again last said of each plugin while the dialog is up, by name, which filling the list again keeps. */
const said = new Map<string, string>();

/** The dialog opened afresh: the controls follow the file again, and no plugin says what its last Load again did. */
export function resetPluginBlocks(): void {
  resetPluginOptions();
  said.clear();
}

const blockOf = (plugin: string): HTMLElement | null => pluginsList().querySelector(`.settings-plugin[data-plugin="${plugin}"]`);

/** What is wrong with each plugin in its block, brought up to date in place, so a control being typed in keeps the focus; a plugin with a problem since its Load again no longer says it loaded. */
export function renderPluginProblems(view: SettingsView): void {
  for (const { name } of view.pluginsInForce) {
    const block = blockOf(name);
    const shown = block?.querySelector<HTMLElement>('.settings-plugin-problems');
    if (!shown) continue;
    const texts = problemsOf(name);
    if (texts.join('\n') === [...shown.children].map((line) => line.textContent).join('\n')) continue;
    lines(shown, 'dialog-error', texts);
    if (texts.length > 0 && said.get(name) === LOADED) say(name, '');
  }
}

const LOADED = 'Loaded.';

/** Say `text` of plugin `name`'s Load again beside it. */
function say(name: string, text: string): void {
  said.set(name, text);
  const now = blockOf(name)?.querySelector('[role="status"]');
  if (now) now.textContent = text;
}

/** What came of a plugin's Load again, and the button after it, at the end of its title's line. */
function loadAgainParts(plugin: string): HTMLElement[] {
  const outcome = element('span', 'dialog-detail');
  outcome.setAttribute('role', 'status');
  outcome.textContent = said.get(plugin) ?? '';
  const button = element('button', 'settings-load-again');
  button.type = 'button';
  button.textContent = 'Load again';
  setTooltip(button, "Take the plugin's newest code from its folder");
  button.addEventListener('click', () => {
    say(plugin, 'Loading…');
    // A problem the block names already is not said twice.
    void loadAgain(plugin).then((problem) => say(plugin, problem === null ? LOADED : problemsOf(plugin).includes(problem) ? 'Not loaded.' : problem), (error: unknown) => say(plugin, `Not loaded: ${String(error)}`));
  });
  return [outcome, button];
}

/** The plugins in the order the list shows them: by title, whatever its capitals, and by name where two share one. */
const byTitle = (a: Listed, b: Listed): number => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }) || a.name.localeCompare(b.name);

/** A plugin the section lists, in force or not. */
type Listed = PluginInSettings | PluginNotInForce;

/** One line of what a plugin says of itself or adds, `label` before it. */
function aboutLine(label: string, text: string): HTMLElement {
  const line = element('p', 'dialog-detail');
  const words = element('span', 'settings-plugin-about');
  words.textContent = text;
  line.append(`${label} `, words);
  return line;
}

/** What the i beside a plugin's title opens: what it is, what it adds and who made it, led by that it is off where it is; none where it says nothing of itself. */
function aboutParts({ about, ...plugin }: Listed): HTMLElement[] {
  if (about === null) return [];
  const description = element('p', 'dialog-detail');
  description.textContent = about.description;
  const lines = [...(about.description === null ? [] : [description]), ...(about.adds.length === 0 ? [] : [aboutLine('Adds', about.adds.join(' · '))]), ...(about.author === null ? [] : [aboutLine('By', about.author)])];
  if (lines.length === 0 || !('off' in plugin && plugin.off)) return lines;
  const off = element('p', 'settings-plugin-about');
  off.textContent = 'Off now. When it is on:';
  return [off, ...lines];
}

/** A plugin's title, its i, its name and its version, with `end` at the line's end. */
function headOf(plugin: Listed, end: HTMLElement[]): HTMLElement {
  const title = element('span', 'dialog-label');
  title.textContent = plugin.title;
  const slug = element('span', 'settings-plugin-name');
  slug.textContent = plugin.name;
  // A plugin whose manifest does not read is titled by its name already.
  const names = plugin.about === null ? [] : [slug];
  const version = element('span', 'settings-plugin-version');
  version.textContent = plugin.about?.version ?? '';
  const info = aboutParts(plugin).length === 0 ? [] : [infoButton(`About ${plugin.title}`, () => aboutParts(plugin))];
  const head = element('div', 'settings-plugin-head');
  head.append(title, ...info, ...names, version, ...end);
  return head;
}

function blockFor(plugin: Listed, parts: HTMLElement[]): HTMLElement {
  const block = element('div', 'settings-plugin');
  block.dataset.plugin = plugin.name;
  block.append(...parts);
  return block;
}

/** The block of a plugin in force: Load again where it has window code, over what is wrong with that code and its options. */
function inForceBlock(view: SettingsView, base: PluginChanges, plugin: PluginInSettings): HTMLElement {
  const problems = element('div', 'settings-plugin-problems');
  problems.setAttribute('aria-live', 'polite');
  return blockFor(plugin, [headOf(plugin, plugin.code ? loadAgainParts(plugin.name) : []), problems, ...optionRows(view, base, plugin)]);
}

/** The block of a plugin not in force: why, in red for one left out and quietly for one switched off, which is out by choice. */
function notInForceBlock(plugin: PluginNotInForce): HTMLElement {
  const state = element('span', 'dialog-detail');
  state.textContent = 'Off';
  const why = element('div');
  if (plugin.why !== null) lines(why, plugin.off ? 'dialog-detail' : 'dialog-error', [`${plugin.off ? 'Would not work if switched on' : 'Not working'}: ${plugin.why}`]);
  const block = blockFor(plugin, [headOf(plugin, plugin.off ? [state] : []), why]);
  block.classList.toggle('is-off', plugin.off);
  return block;
}

/**
 * Fill the list from the settings as they stand, or as a Reset of `plugins` put them (`base`): a block per plugin, in force or not.
 * A Reset forgets the controls changed before it, so what they show is what the save writes.
 */
export function renderPluginBlocks(view: SettingsView, base: PluginChanges = view.plugins.value): void {
  // Its button goes with the blocks drawn anew.
  closeInfo();
  pluginsList().replaceChildren(...[...view.pluginsInForce, ...view.pluginsNotInForce].sort(byTitle).map((plugin) => ('off' in plugin ? notInForceBlock(plugin) : inForceBlock(view, base, plugin))));
  renderPluginProblems(view);
}
