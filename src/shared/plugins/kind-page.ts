import { fieldsOf, unknownFields } from '../helpers/fields';
import { PAGE_FIELDS, type KindPage } from '@ortho-code/claude-ui-plugin-kit';

/** A host a page may load from: an https origin, or a path under one, with no query, fragment, login or wildcard, as a content security policy takes it. */
const HOST = /^https:\/\/[a-z0-9.-]+(?::\d+)?(?:\/[A-Za-z0-9._~\-/@]*)?$/;

/**
 * A kind's `page`, checked: each list of hosts, an entry that is not one left out and noted, so a page loads from no host its plugin did not name as one.
 * A `page` left out, or one that is not an object, declares no host.
 */
export function checkKindPage(value: unknown, at: string): { page: KindPage; notes: string[] } {
  const notes: string[] = [];
  const page: KindPage = { scripts: [], styles: [], fonts: [] };
  if (value === undefined || value === null) return { page, notes };
  if (typeof value !== 'object' || Array.isArray(value)) return { page, notes: [`${at}.page is not an object; its pages load from no host.`] };
  const field = fieldsOf(value as Record<string, unknown>, PAGE_FIELDS);
  for (const name of PAGE_FIELDS) {
    const list = field(name) ?? [];
    if (!Array.isArray(list)) {
      notes.push(`${at}.page.${name} is not a list; it is left out.`);
      continue;
    }
    for (const host of list) {
      if (typeof host === 'string' && HOST.test(host)) page[name].push(host);
      else notes.push(`${at}.page.${name}: ${JSON.stringify(host)} is not an https origin or a path under one; it is left out.`);
    }
  }
  for (const other of unknownFields(value as Record<string, unknown>, PAGE_FIELDS)) notes.push(`${at}.page: ${other} is not a field this build reads; it is ignored.`);
  return { page, notes };
}
