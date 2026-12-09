import { expandedStrength, isStatus, NEEDS_YOU, YOUR_TURN_STATUS } from '../../../shared/status/looks';
import type { NeedsYouCategory, NeedsYouRegistry } from '../../../shared/status/needs-you';
import type { ViewDef } from '../../../shared/views/view';
import type { ByIdKey } from '../../../shared/config/settings';
import { store } from '../../state/app';
import { element } from '../../ui/dom';
import { statusLabel } from '../../status/state-lines';
import { stateClass } from '../../status/status-dot';
import { settingsNeedsYouList, settingsViewsList } from './sections';

const settingsStrengthList = document.getElementById('settings-strength-list')!;

/** A dot drawn as a session's dot showing `state` is, in its look (`stateClass`). */
const dotFor = (state: string): HTMLElement => element('span', `nudge single ${stateClass(state)}`);

/** A row of the read-only lists: a dot in the look of `state` where it has one, a name, its id where it has one, and short lines after it, such as "off". */
function listRow(className: string, state: string | null, name: string, id: string | null, tags: string[]): HTMLElement {
  const row = element('div', `settings-row ${className}`);
  const label = element('span', 'settings-row-name');
  label.textContent = name;
  row.append(...(state === null ? [] : [dotFor(state)]), label);
  if (id !== null) {
    const code = element('code', 'settings-row-id');
    code.textContent = id;
    row.append(code);
  }
  for (const tag of tags) {
    const line = element('span', `settings-tag${tag.startsWith('changed') ? ' changed' : ''}`);
    line.textContent = tag;
    row.append(line);
  }
  return row;
}

/** `row` as the row of `id` of the setting `key` changes by id: found by both, for its own Default line and for "Only what differs". */
function idRow(row: HTMLElement, key: ByIdKey, id: string): HTMLElement {
  row.dataset.idOf = key;
  row.dataset.id = id;
  const host = element('span', 'settings-default');
  host.hidden = true;
  row.append(host);
  return row;
}

/** What a setting changed by id changes of one id from what the app ships, as a line: "changed: enabled, roles"; none for an id it leaves alone or names to no effect. */
const changedLine = (changes: Readonly<Record<string, string[]>>, id: string): string[] => {
  const fields = changes[id] ?? [];
  return fields.length === 0 ? [] : [`changed: ${fields.join(', ')}`];
};

/** The categories the lists show: each a type in force files under, or one `needsYou` changes, so the change has its row; one that nothing could mark, such as one only a plugin switched off fills, is no empty heading. */
const shownCategories = (registry: NeedsYouRegistry, changes: Readonly<Record<string, string[]>>): NeedsYouCategory[] =>
  registry.categories.filter((category) => changedLine(changes, category.id).length > 0 || registry.types.some((type) => type.category === category.id));

/**
 * The needs-you categories in force, in Now's order, each with its types: what can mark a session, which are off, and what `needsYou` changed.
 * Your turn's types are drawn as the statuses they are, since claude's status shows them.
 */
export function renderNeedsYouList(registry: NeedsYouRegistry, changes: Readonly<Record<string, string[]>>): void {
  settingsNeedsYouList.replaceChildren(
    ...shownCategories(registry, changes).map((category) => {
      const block = element('div', 'settings-category');
      block.append(idRow(listRow('settings-category-row', `needs:${category.id}`, category.label, category.id, [...(category.enabled ? [] : ['off']), ...changedLine(changes, category.id)]), 'needsYou', category.id));
      for (const type of registry.types.filter((t) => t.category === category.id)) {
        const status = YOUR_TURN_STATUS[type.id];
        // A type for some of its kind's roles names them in the words its kind gives them.
        const kind = store.get().pluginKinds.find((each) => each.id === type.of);
        const roles = type.roles === null || kind === undefined || type.roles.length === kind.roles.length ? [] : [`for ${type.roles.map((role) => kind.roles.find((each) => each.value === role)?.words ?? role).join(', ')}`];
        const drawn = status === undefined ? [] : ["claude's status"];
        block.append(idRow(listRow('settings-type-row', status ?? `needs:${type.id}`, type.label, type.id, [...(type.enabled ? [] : ['off']), ...roles, ...drawn, ...changedLine(changes, type.id)]), 'needsYou', type.id));
      }
      return block;
    }),
  );
}

/** The views in force, the app's then yours and the plugins': which there are, which come from files (`yours.ids`) and which of those from a plugin (`yours.plugins`, by id), and what `views` changed. */
export function renderViewsList(views: readonly ViewDef[], changes: Readonly<Record<string, string[]>>, yours: { ids: readonly string[]; plugins: Readonly<Record<string, string>> }): void {
  const from = (id: string): string[] => (yours.plugins[id] !== undefined ? [`the plugin ${yours.plugins[id]}`] : yours.ids.includes(id) ? ['yours'] : []);
  settingsViewsList.replaceChildren(...views.map((view) => idRow(listRow('settings-view-row', null, view.name, view.id, [...from(view.id), ...changedLine(changes, view.id)]), 'views', view.id)));
}

/** The strength order in force, top to bottom, `needs-you` opened into the categories it stands for, each in its look: the statuses and the categories the lists show, an entry naming no category in force left out. */
export function renderStrengthList(order: readonly string[], registry: NeedsYouRegistry, changes: Readonly<Record<string, string[]>>): void {
  const categories = new Map(shownCategories(registry, changes).map((category) => [category.id, category.label]));
  const shown = (entry: string): boolean => entry === NEEDS_YOU || categories.has(entry) || isStatus(entry);
  settingsStrengthList.replaceChildren(
    ...expandedStrength(order, registry).filter(shown).map((entry) => {
      const item = element('li');
      const category = categories.get(entry);
      if (entry === NEEDS_YOU) item.append(listRow('settings-strength-row', 'needs', 'Needs you, any other reason', null, []));
      else if (category !== undefined) item.append(listRow('settings-strength-row', `needs:${entry}`, category, entry, []));
      else item.append(listRow('settings-strength-row', entry, statusLabel(entry), entry, []));
      return item;
    }),
  );
}
