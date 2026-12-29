import type { ByIdKey } from '../../../shared/config/settings';
import { element } from '../../ui/dom';

/** `row` as the row of `id` of the setting `key` changes by id: found by both, for its own Default line and for "Only what differs". */
export function idRow(row: HTMLElement, key: ByIdKey, id: string): HTMLElement {
  row.dataset.idOf = key;
  row.dataset.id = id;
  const host = element('span', 'settings-default');
  host.hidden = true;
  row.append(host);
  return row;
}
