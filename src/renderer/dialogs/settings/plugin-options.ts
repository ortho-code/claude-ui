import type { SettingsView } from '../../../shared/config/settings';
import type { OptionDecl } from '../../../shared/plugins/contract';
import type { PluginChanges } from '../../../shared/plugins/settings';
import { element } from '../../ui/dom';
import { listen } from '../../ui/modal';

/**
 * Settings › Plugins: each plugin in force by its title, with a control for each option it declares that Settings can draw, showing what the settings give it, else its default (decision 0389).
 * A control put back at its default, or a field left empty, takes the option out of `plugins`, as a setting at its default is never written; the other kinds are set in the file by hand.
 */

const host = (): HTMLElement => document.getElementById('settings-plugins-list')!;

/** The values changed since the dialog last filled them, by plugin and option, null for one taken out, which a change to the file while it is open must not overwrite. */
let edited: Record<string, Record<string, unknown>> = {};

/** The dialog opened afresh: the controls follow the file again. */
export function resetPluginOptions(): void {
  edited = {};
}

/** Whether Settings draws a control for `option`: a switch, a dropdown, or a field for a text or a list of texts. */
const drawn = (option: OptionDecl): boolean => option.kind === 'on-off' || option.kind === 'choice' || option.kind === 'text' || (option.kind === 'list' && option.fields === undefined);

/** What a control shows: the change made in the dialog, else what `base` gives where it is of the option's kind, else its default; undefined for none of them. */
function shown(base: PluginChanges, plugin: string, option: OptionDecl): unknown {
  const changed = edited[plugin];
  if (changed !== undefined && option.name in changed) return changed[option.name] ?? option.default;
  const given = base[plugin]?.options?.[option.name];
  return ofKind(option, given) ? given : option.default;
}

/** Whether `value` is one `option`'s control can show. */
function ofKind(option: OptionDecl, value: unknown): boolean {
  if (option.kind === 'on-off') return typeof value === 'boolean';
  if (option.kind === 'choice') return typeof value === 'string' && (option.values ?? []).includes(value);
  if (option.kind === 'list') return Array.isArray(value) && value.every((item) => typeof item === 'string');
  return typeof value === 'string';
}

/** A list of texts as its field writes it, and back: items between commas, each trimmed, the empty ones left out. */
const listText = (value: unknown): string => (Array.isArray(value) ? value.join(', ') : '');
const listOf = (text: string): string[] => text.split(',').map((item) => item.trim()).filter((item) => item !== '');

/** The control for `option`, marked with its plugin and name, so a change is read back by them. */
function control(option: OptionDecl, value: unknown): HTMLInputElement | HTMLSelectElement {
  if (option.kind === 'on-off') {
    const input = element('input', 'settings-switch');
    input.type = 'checkbox';
    input.setAttribute('role', 'switch');
    input.checked = value === true;
    return input;
  }
  if (option.kind === 'choice') {
    const select = element('select', 'dialog-field');
    // A choice with no default shows nothing chosen until one is.
    if (option.default === undefined) select.append(new Option('', ''));
    select.append(...(option.values ?? []).map((one) => new Option(one, one)));
    select.value = typeof value === 'string' ? value : '';
    return select;
  }
  const input = element('input', 'dialog-field');
  input.type = 'text';
  input.spellcheck = false;
  input.autocomplete = 'off';
  input.value = option.kind === 'list' ? listText(value) : typeof value === 'string' ? value : '';
  input.placeholder = option.kind === 'list' ? listText(option.default) : typeof option.default === 'string' ? option.default : '';
  return input;
}

/** One option's row, in its words; it cannot be used while `plugins` has a mistake in its shape, since a save would write the setting whole over every entry of it. */
function optionRow(view: SettingsView, base: PluginChanges, plugin: string, option: OptionDecl): HTMLElement {
  const input = control(option, shown(base, plugin, option));
  input.dataset.plugin = plugin;
  input.dataset.option = option.name;
  input.dataset.kind = option.kind;
  input.disabled = view.plugins.problem !== null;
  const words = option.words ?? option.name;
  if (option.kind === 'on-off') {
    const row = element('label', 'dialog-choice');
    row.append(input, ` ${words}`);
    return row;
  }
  // Labelled by its words alone, by id: a label around a dropdown would read its options into its name.
  input.id = `settings-option-${plugin.replace('/', '--')}-${option.name}`;
  const row = element('div', 'settings-plugin-option');
  const label = element('label', 'dialog-detail');
  label.htmlFor = input.id;
  label.textContent = words;
  row.append(label, input);
  return row;
}

/**
 * Fill the list from the settings as they stand, or as a Reset of `plugins` put them (`base`): a block per plugin in force with an option Settings draws, its title over its controls.
 * A Reset forgets the controls changed before it, so what they show is what the save writes.
 */
export function renderPluginOptions(view: SettingsView, base: PluginChanges = view.plugins.value): void {
  host().replaceChildren(
    ...view.pluginsInForce.flatMap((plugin) => {
      const options = plugin.options.filter(drawn);
      if (options.length === 0) return [];
      const block = element('div', 'settings-plugin');
      block.dataset.plugin = plugin.name;
      const title = element('span', 'dialog-label');
      title.textContent = plugin.title;
      block.append(title, ...options.map((option) => optionRow(view, base, plugin.name, option)));
      return [block];
    }),
  );
}

/** Whether `value` is what `option` has while not given, so it is taken out rather than written. */
const atDefault = (option: OptionDecl | undefined, value: unknown): boolean => value === null || JSON.stringify(value) === JSON.stringify(option?.default);

/** `plugins` as a save would write it with the values changed here over `base`, what is in force or what a Reset put in its place; null for none changed, or while `plugins` has a mistake in its shape, so nothing is pending. */
export function pluginsChange(view: SettingsView, base: PluginChanges = view.plugins.value): PluginChanges | null {
  if (Object.keys(edited).length === 0 || view.plugins.problem !== null) return null;
  const next = structuredClone(base);
  for (const [plugin, options] of Object.entries(edited)) {
    const declared = view.pluginsInForce.find((one) => one.name === plugin)?.options ?? [];
    for (const [name, value] of Object.entries(options)) {
      const entry = (next[plugin] ??= {});
      if (atDefault(declared.find((option) => option.name === name), value)) delete entry.options?.[name];
      else entry.options = { ...entry.options, [name]: value };
      if (entry.options !== undefined && Object.keys(entry.options).length === 0) delete entry.options;
      if (Object.keys(entry).length === 0) delete next[plugin];
    }
  }
  return next;
}

/** The value a control holds, null for an empty field or nothing chosen, which takes the option out. */
function valueOf(input: HTMLInputElement | HTMLSelectElement): unknown {
  if (input instanceof HTMLInputElement && input.type === 'checkbox') return input.checked;
  if (input.dataset.kind === 'list') {
    const items = listOf(input.value);
    return items.length === 0 ? null : items;
  }
  return input.value.trim() === '' ? null : input.value.trim();
}

/** While the dialog is up: a control changed, telling `changed` too. */
export function pluginOptionListeners(changed: () => void): (() => void)[] {
  return [
    listen(host(), 'input', (event) => {
      const input = event.target as HTMLInputElement | HTMLSelectElement;
      const { plugin, option } = input.dataset;
      if (plugin === undefined || option === undefined) return;
      edited = { ...edited, [plugin]: { ...edited[plugin], [option]: valueOf(input) } };
      changed();
    }),
  ];
}
