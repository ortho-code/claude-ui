import { settingsFileWith, type BridgeFixture } from './fixture';

/** The groups and nested sessions a check arranges on the plugin kit's stand-in plugins: `shelves` of `acme/shelves` with the shelf each session is `on`, and `heads` of `acme/threads` with the head each session is `under`; `settings` is what else settings.json holds. */
export interface Arrangement {
  shelves?: { id: string; name: string; project: string }[];
  on?: Record<string, string>;
  heads?: string[];
  under?: Record<string, string>;
  settings?: Record<string, unknown>;
}

/** An arrangement as the two plugins keep it, and settings.json naming the grouping and the nesting it arranges as the ones drawn. */
export function arranged({ shelves, on = {}, heads, under = {}, settings = {} }: Arrangement): Pick<BridgeFixture, 'pluginData' | 'sessionData' | 'settings'> {
  const threads = { ...Object.fromEntries((heads ?? []).map((id) => [id, { head: true }])), ...Object.fromEntries(Object.entries(under).map(([id, head]) => [id, { in: head }])) };
  return {
    pluginData: shelves === undefined ? {} : { 'acme/shelves': { shelves } },
    sessionData: {
      ...(shelves === undefined ? {} : { 'acme/shelves': Object.fromEntries(Object.entries(on).map(([id, shelf]) => [id, { shelf }])) }),
      ...(heads === undefined ? {} : { 'acme/threads': threads }),
    },
    settings: settingsFileWith('settings.json', { ...(shelves === undefined ? {} : { grouping: 'acme/shelves/shelf' }), ...(heads === undefined ? {} : { nesting: 'acme/threads/thread' }), ...settings }),
  };
}
