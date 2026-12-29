import type { SettingsView } from '../../../shared/config/settings';
import type { PluginChanges, PluginInSettings } from '../../../shared/plugins/settings';
import { element } from '../../ui/dom';
import { setTooltip } from '../../ui/tooltip';
import { lines } from './field';
import { optionRows, pluginsList, resetPluginOptions } from './plugin-options';

/**
 * Settings › Plugins: a block for each plugin in force, by title, its title and name, with Load again where it has window code, what is wrong with its window code, and its options (plugin-options.ts).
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
const byTitle = (a: PluginInSettings, b: PluginInSettings): number => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }) || a.name.localeCompare(b.name);

/**
 * Fill the list from the settings as they stand, or as a Reset of `plugins` put them (`base`): a block per plugin in force with window code or an option Settings draws, its title and name, with Load again where it has code, over what is wrong with it and its controls.
 * A Reset forgets the controls changed before it, so what they show is what the save writes.
 */
export function renderPluginBlocks(view: SettingsView, base: PluginChanges = view.plugins.value): void {
  pluginsList().replaceChildren(
    ...[...view.pluginsInForce].sort(byTitle).flatMap((plugin) => {
      const options = optionRows(view, base, plugin);
      if (options.length === 0 && !plugin.code) return [];
      const block = element('div', 'settings-plugin');
      block.dataset.plugin = plugin.name;
      const title = element('span', 'dialog-label');
      title.textContent = plugin.title;
      const head = element('div', 'settings-plugin-head');
      const slug = element('span', 'settings-plugin-name');
      slug.textContent = plugin.name;
      head.append(title, slug, ...(plugin.code ? loadAgainParts(plugin.name) : []));
      const problems = element('div', 'settings-plugin-problems');
      problems.setAttribute('aria-live', 'polite');
      block.append(head, problems, ...options);
      return [block];
    }),
  );
  renderPluginProblems(view);
}
