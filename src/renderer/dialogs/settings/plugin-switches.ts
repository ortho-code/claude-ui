import type { SettingsView } from '../../../shared/config/settings';
import { needing, withSwitched, type PluginChanges, type PluginInSettings, type PluginNotInForce } from '../../../shared/plugins/settings';
import { element } from '../../ui/dom';
import { listen } from '../../ui/modal';
import { pluginsList } from './plugin-options';

/**
 * The switch of each plugin in its block of Settings › Plugins (plugin-blocks.ts), which waits for Save as every control there does, and what switching it does to the plugins that require each other, said before the save.
 * It never switches another plugin: each stays as its own switch says (decision 0429).
 */

/** A plugin the section lists, in force or not. */
export type Listed = PluginInSettings | PluginNotInForce;

/** The switches moved since the dialog opened, by plugin, which a change to the file while it is open must not overwrite. */
let switched: Record<string, boolean> = {};

/** The dialog opened afresh, or a Reset of the whole setting: the switches follow the settings again. */
export function resetPluginSwitches(): void {
  switched = {};
}

/** `plugin`'s switch follows the settings again. */
export function resetSwitchOf(plugin: string): void {
  switched = Object.fromEntries(Object.entries(switched).filter(([name]) => name !== plugin));
}

/** Whether `name`'s switch stands on: as moved in the dialog, else as `base` gives it; a move counts for nothing while `plugins` has a mistake in its shape, as it is not saved then. */
const isOn = (view: SettingsView, base: PluginChanges, name: string): boolean => (view.plugins.problem === null ? switched[name] : undefined) ?? base[name]?.enabled !== false;

/** `plugins` with the switches moved here over `base`; null for none moved, or while `plugins` has a mistake in its shape, so nothing is pending. */
export function pluginsSwitched(view: SettingsView, base: PluginChanges = view.plugins.value): PluginChanges | null {
  const moved = Object.entries(switched);
  if (moved.length === 0 || view.plugins.problem !== null) return null;
  return moved.reduce((changes, [name, on]) => withSwitched(changes, name, on), base);
}

/** The switch of `plugin`, off and on by its title; it cannot be used while `plugins` has a mistake in its shape, as the options cannot. */
export function pluginSwitch(view: SettingsView, plugin: Listed): HTMLInputElement {
  const input = element('input', 'settings-switch');
  input.type = 'checkbox';
  input.setAttribute('role', 'switch');
  input.setAttribute('aria-label', plugin.title);
  input.dataset.switches = plugin.name;
  input.disabled = view.plugins.problem !== null;
  return input;
}

/** Where a block says what its switch's place means. */
export function switchLines(): HTMLElement {
  const host = element('div', 'settings-plugin-state');
  host.setAttribute('aria-live', 'polite');
  return host;
}

/** Bring each block in line with where the switches stand, in place, so the one just pressed keeps the focus. */
export function renderPluginSwitches(view: SettingsView, base: PluginChanges = view.plugins.value): void {
  const all: Listed[] = [...view.pluginsInForce, ...view.pluginsNotInForce];
  for (const plugin of all) {
    const block = pluginsList().querySelector<HTMLElement>(`.settings-plugin[data-plugin="${plugin.name}"]`);
    if (block === null) continue;
    const on = isOn(view, base, plugin.name);
    block.classList.toggle('is-off', !on);
    block.querySelector<HTMLInputElement>('[data-switches]')!.checked = on;
    const said = lineOf(plugin, on, all, (name) => isOn(view, base, name));
    const line = element('p', said?.wrong ? 'dialog-error' : 'dialog-detail');
    line.textContent = said?.text ?? '';
    const host = block.querySelector<HTMLElement>('.settings-plugin-state')!;
    if (host.textContent !== line.textContent || host.firstElementChild?.className !== line.className) host.replaceChildren(...(said === null ? [] : [line]));
  }
}

interface Line {
  text: string;
  wrong: boolean;
}

/** What `plugin`'s block says with its switch `on` or off, `onNow` answering for the others; null for nothing. */
function lineOf(plugin: Listed, on: boolean, all: readonly Listed[], onNow: (name: string) => boolean): Line | null {
  // One in force says nothing of one it needs being switched off: that one's own block does.
  if (!('off' in plugin)) return on ? null : goesAlong(plugin, all, onNow);
  if (on) {
    const lacks = lackOf(plugin, all, onNow, new Set());
    if (lacks === null) return null;
    if (lacks.own) return { text: `Not working: ${lacks.why}`, wrong: true };
    return { text: plugin.off ? `It ${lacks.why}.` : `Not working: it ${lacks.why}.`, wrong: true };
  }
  // Whatever it requires, and which kinds that gives, is not looked at once it is off, so only files that do not read are left to say.
  return plugin.why === null || plugin.about !== null ? null : { text: `Would not work if switched on: ${plugin.why}`, wrong: false };
}

/** Why a plugin would not work with the switches where they stand: a mistake of its `own`, or what it needs. */
interface Lack {
  own: boolean;
  why: string;
}

/**
 * Why `plugin`, its switch on, would not work once saved, as main would find it (`byRequirements`), through what it needs too; null where it would.
 * `asked` holds the plugins on the way here, which one needing itself comes back to.
 */
function lackOf(plugin: Listed, all: readonly Listed[], onNow: (name: string) => boolean, asked: ReadonlySet<string>): Lack | null {
  const known = new Map(all.map((each) => [each.name, each]));
  const requires = plugin.about?.requires ?? [];
  const inForce = (name: string): boolean => known.has(name) && !('off' in known.get(name)!);
  // With all it needs in force as last read, what kept it out is its own.
  if ('off' in plugin && plugin.why !== null && requires.every(inForce)) return { own: true, why: plugin.why };
  const missing = requires.filter((name) => !known.has(name));
  if (missing.length > 0) return { own: false, why: `needs ${missing.join(' and ')}, which no plugin is named` };
  const needed = requires.map((name) => known.get(name)!);
  const off = needed.filter(({ name }) => !onNow(name));
  if (off.length > 0) return { own: false, why: `needs ${titles(off)}, which ${off.length === 1 ? 'is' : 'are'} off` };
  const further = new Set([...asked, plugin.name]);
  const failing = needed.filter((each) => further.has(each.name) || lackOf(each, all, onNow, further) !== null);
  return failing.length === 0 ? null : { own: false, why: `needs ${titles(failing)}, which ${failing.length === 1 ? 'does' : 'do'} not work` };
}

/** What stops working with `plugin`, in force now and its switch off: the plugins in force that need it, itself or through another, and whose own switch stands on. */
function goesAlong(plugin: Listed, all: readonly Listed[], onNow: (name: string) => boolean): Line | null {
  const inForce = all.flatMap((other) => ('off' in other ? [] : [{ name: other.name, title: other.title, requires: other.about.requires }]));
  const along = needing(inForce, plugin.name).filter(({ name }) => onNow(name));
  if (along.length === 0) return null;
  const names = titles(along);
  return { text: along.length === 1 ? `${names} needs this plugin, so ${names} stops working too.` : `${names} need this plugin, so they stop working too.`, wrong: true };
}

const titles = (plugins: readonly { title: string }[]): string => {
  const each = plugins.map(({ title }) => title);
  return each.length < 2 ? each.join('') : `${each.slice(0, -1).join(', ')} and ${each.at(-1)}`;
};

/** While the dialog is up: a switch moved, telling `changed`. */
export function pluginSwitchListeners(changed: () => void): (() => void)[] {
  return [
    listen(pluginsList(), 'input', (event) => {
      const input = event.target as HTMLInputElement;
      const name = input.dataset.switches;
      if (name === undefined) return;
      switched = { ...switched, [name]: input.checked };
      changed();
    }),
  ];
}
