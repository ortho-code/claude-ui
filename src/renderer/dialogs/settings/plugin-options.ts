import type { SettingsView } from '../../../shared/config/settings';
import type { OptionDecl } from '../../../shared/plugins/contract';
import type { PluginChanges } from '../../../shared/plugins/settings';
import { element } from '../../ui/dom';
import { listen } from '../../ui/modal';

/**
 * Settings › Plugins: each plugin in force by its title, with a switch for each `on-off` option it declares, showing what the settings give it, else its default.
 * A switch put back at its default takes the option out of `plugins`, as a setting at its default is never written; the other kinds are set in the file by hand.
 */

const host = (): HTMLElement => document.getElementById('settings-plugins-list')!;

/** The switches changed since the dialog last filled them, by plugin and option, which a change to the file while it is open must not overwrite. */
let edited: Record<string, Record<string, boolean>> = {};

/** The dialog opened afresh: the switches follow the file again. */
export function resetPluginOptions(): void {
  edited = {};
}

/** What a switch shows: the change made in the dialog, else what `base` gives, else its default. */
function shown(base: PluginChanges, plugin: string, option: OptionDecl): boolean {
  const given = base[plugin]?.options?.[option.name];
  return edited[plugin]?.[option.name] ?? (typeof given === 'boolean' ? given : option.default === true);
}

/** One option's switch, in its words; one that cannot be used while `plugins` has a mistake in its shape, since a save would write the setting whole over every entry of it. */
function optionSwitch(view: SettingsView, base: PluginChanges, plugin: string, option: OptionDecl): HTMLLabelElement {
  const row = element('label', 'dialog-choice');
  const input = element('input', 'settings-switch');
  input.type = 'checkbox';
  input.setAttribute('role', 'switch');
  input.dataset.plugin = plugin;
  input.dataset.option = option.name;
  input.checked = shown(base, plugin, option);
  input.disabled = view.plugins.problem !== null;
  row.append(input, ` ${option.words ?? option.name}`);
  return row;
}

/**
 * Fill the list from the settings as they stand, or as a Reset of `plugins` put them (`base`): a block per plugin in force with an `on-off` option, its title over its switches.
 * A Reset forgets the switches changed before it, so what they show is what the save writes.
 */
export function renderPluginOptions(view: SettingsView, base: PluginChanges = view.plugins.value): void {
  host().replaceChildren(
    ...view.pluginsInForce.flatMap((plugin) => {
      const switches = plugin.options.filter((option) => option.kind === 'on-off');
      if (switches.length === 0) return [];
      const block = element('div', 'settings-plugin');
      block.dataset.plugin = plugin.name;
      const title = element('span', 'dialog-label');
      title.textContent = plugin.title;
      block.append(title, ...switches.map((option) => optionSwitch(view, base, plugin.name, option)));
      return [block];
    }),
  );
}

/** `plugins` as a save would write it with the switches changed here over `base`, what is in force or what a Reset put in its place; null for none changed, or while `plugins` has a mistake in its shape, so nothing is pending. */
export function pluginsChange(view: SettingsView, base: PluginChanges = view.plugins.value): PluginChanges | null {
  if (Object.keys(edited).length === 0 || view.plugins.problem !== null) return null;
  const next = structuredClone(base);
  for (const [plugin, options] of Object.entries(edited)) {
    const declared = view.pluginsInForce.find((one) => one.name === plugin)?.options ?? [];
    for (const [name, on] of Object.entries(options)) {
      const entry = (next[plugin] ??= {});
      if (on === declared.find((option) => option.name === name)?.default) delete entry.options?.[name];
      else entry.options = { ...entry.options, [name]: on };
      if (entry.options !== undefined && Object.keys(entry.options).length === 0) delete entry.options;
      if (Object.keys(entry).length === 0) delete next[plugin];
    }
  }
  return next;
}

/** While the dialog is up: a switch changed, telling `changed` too. */
export function pluginOptionListeners(changed: () => void): (() => void)[] {
  return [
    listen(host(), 'input', (event) => {
      const input = event.target as HTMLInputElement;
      const { plugin, option } = input.dataset;
      if (plugin === undefined || option === undefined) return;
      edited = { ...edited, [plugin]: { ...edited[plugin], [option]: input.checked } };
      changed();
    }),
  ];
}
