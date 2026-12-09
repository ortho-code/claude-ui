import path from 'node:path';
import type { DetailLine, FactValue, KindManifest, KnownLink } from '../src/shared/plugins/contract';
import type { PluginLinks, StoredLink } from '../src/shared/plugins/stored-link';
import type { LoadedPlugin } from '../src/main/plugins/runs';
import { pluginCategories, pluginTypes, withCategories, type NeedsYouRegistry } from '../src/shared/status/needs-you';
import { registerAppKinds } from '../src/kinds';
import { checkedManifest, pluginReport } from './plugins';
import { appNeedsYou, jsoncFilesIn } from './renderer/support/bundled';

/**
 * A plugin of tickets, `acme/tickets`, that the app's own tests drive whatever a plugin's kind of link does, so they name no plugin the app ships.
 * Its kind `ticket` has two roles, a state with a value that carries tokens, a standing with a rule per tone, and eight needs-you types: several in one category, one for a role, one whose reasons stay, one with tokens, one for every role, one with `from`.
 * Its kind `page` has none of those and never settles, a second kind beside it.
 */

/** The fixture plugin's folder, whose manifest and needs-you types the tests read rather than copy; by `__dirname`, which both the unit tests and the window's checks give a module. */
export const TICKETS_DIR = path.resolve(__dirname, 'fixtures/plugins/acme/tickets');

export const TICKETS = 'acme/tickets';

const ticketsManifest = checkedManifest(TICKETS, TICKETS_DIR);

/** The fixture's kinds, `ticket` then `page`. */
export const ticketKinds: readonly KindManifest[] = ticketsManifest.links.kinds;

/** The fixture as main loads a plugin, ready to start: with a script that reads records, so it does not run before the sessions are listed, and main gives what it stored of its links as it is. */
export const ticketsPlugin = (): LoadedPlugin => ({ name: TICKETS, dir: TICKETS_DIR, manifest: { ...ticketsManifest, links: { ...ticketsManifest.links, run: 'links.js', records: [{ record: 'acme-ticket' }] } }, revision: 'test', added: [], needsYou: [], views: { files: [], unread: [] }, options: {} });

/** A ticket as a test gives it: its number, and what the plugin tells of it, each left out where it tells nothing. */
export interface TestTicket {
  n: number;
  title?: string;
  role?: 'owner' | 'watcher' | null;
  settled?: boolean | null;
  state?: FactValue[];
  untold?: string[];
  /** The lines under its name, as the plugin tells them. */
  details?: DetailLine[];
}

/** A ticket's key, as the plugin keys it. */
const ticketKeyOf = (n: number): string => `T-${n}`;

/** The link the plugin prints of `ticket` for a session, labelled by its key and title. */
function storedTicket(ticket: TestTicket): StoredLink {
  const key = ticketKeyOf(ticket.n);
  return { kind: 'ticket', key, label: ticket.title === undefined ? key : `${key} · ${ticket.title}`, details: [], muted: false, opens: { url: `https://tickets.acme.test/${key}` }, role: null, settled: null };
}

/** What the plugin tells of `ticket`: the names it is found by, its facts, and only what the test gives beside them. */
function knownTicket(ticket: TestTicket): KnownLink {
  return {
    names: [ticketKeyOf(ticket.n), String(ticket.n)],
    facts: { state: ticket.state ?? [] },
    ...(ticket.role === undefined ? {} : { role: ticket.role }),
    ...(ticket.settled === undefined ? {} : { settled: ticket.settled }),
    ...(ticket.untold === undefined ? {} : { untold: { state: ticket.untold } }),
    ...(ticket.details === undefined ? {} : { details: ticket.details }),
  };
}

/** A page a session wrote, by its title, which the plugin prints as a link of the kind `page` that opens its address in the browser. */
const storedPage = (title: string): StoredLink => ({ kind: 'page', key: `page:${title}`, label: title, details: [], muted: false, opens: { url: `https://pages.acme.test/${encodeURIComponent(title)}` }, role: null, settled: null });

/** A page at `url` that opens in the Editor, shown from the file `source`, its link given at `at`, called `title` at version `seq` where it has one, as the plugin prints it. */
export const editorPage = (url: string, source: string, at: string, title = 'Page', seq: number | null = 1): StoredLink => ({ kind: 'page', key: url, label: seq === null ? title : `${title} · v${seq}`, details: [], muted: false, opens: { url, editor: { source, at, title, seq } }, role: null, settled: null });

/** What main tells of the fixture plugin when its links are `bySession`, as given, with nothing known of them. */
export const ticketsLinks = (bySession: Readonly<Record<string, readonly StoredLink[]>>): PluginLinks => pluginReport(TICKETS, ticketKinds, bySession);

/** What main tells of the fixture plugin: its kinds, the tickets of each session named and, after them, the pages of each named in `pages`, by title or as the link itself (`editorPage`); what it knows of each ticket; `problem` where it cannot tell. */
export function ticketsReport(bySession: Readonly<Record<string, readonly TestTicket[]>>, problem: string | null = null, pages: Readonly<Record<string, readonly (string | StoredLink)[]>> = {}): PluginLinks {
  const all = Object.values(bySession).flat();
  const ids = [...new Set([...Object.keys(bySession), ...Object.keys(pages)])];
  const sessions = Object.fromEntries(ids.map((id) => [id, [...(bySession[id] ?? []).map(storedTicket), ...(pages[id] ?? []).map((page) => (typeof page === 'string' ? storedPage(page) : page))]]));
  return pluginReport(TICKETS, ticketKinds, sessions, { problem, known: { ticket: Object.fromEntries(all.map((ticket) => [ticketKeyOf(ticket.n), knownTicket(ticket)])) } });
}

/** The fixture's needs-you type files, in the order of their names, each read with main's own reader. */
export const ticketTypeFiles = (): { name: string; json: unknown }[] => jsoncFilesIn(path.join(TICKETS_DIR, 'needs-you'));

/** The app's own needs-you categories and types, from `bundled/needs-you/`, with the fixture's categories and types placed among them, as main places a plugin's (`pluginCategories`, `pluginTypes`). */
export function ticketsNeedsYou(): NeedsYouRegistry {
  const files = ticketTypeFiles();
  const own = pluginCategories(files, new Set(appNeedsYou().categories.map((category) => category.id)));
  if (own.problems.length > 0) throw new Error(`the tickets fixture's needs-you categories do not place: ${own.problems.join(' ')}`);
  const registry = withCategories(appNeedsYou(), own.categories);
  const placed = pluginTypes(files, {
    kinds: ticketKinds.map((kind) => kind.id),
    rolesOf: (of) => ticketKinds.find((kind) => kind.id === of)?.roles.map((role) => role.value) ?? null,
    categories: new Set(registry.categories.map((category) => category.id)),
    taken: new Set(registry.types.map((type) => type.id)),
  });
  if (placed.problems.length > 0) throw new Error(`the tickets fixture's needs-you types do not place: ${placed.problems.join(' ')}`);
  return { ...registry, types: [...registry.types, ...placed.types].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) };
}

/** Give the process the kinds of link main's start-up gives the tests: the tickets fixture's. */
export function registerMainKinds(): void {
  registerAppKinds(ticketKinds);
}
