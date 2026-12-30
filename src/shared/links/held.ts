import type { HeldLink } from '@ortho-code/claude-ui-plugin-kit';

/** The links each session is held to, by session id, in the order held: the one a panel's row started it for, which no transcript names until the session acts on it. */
export type HeldLinksById = Record<string, HeldLink[]>;

const HTTP = /^https?:\/\//i;

/** Whether `value` is a held link as one is kept: a kind and an http or https address. */
const isHeldLink = (value: unknown): value is HeldLink =>
  typeof value === 'object' && value !== null && typeof (value as HeldLink).kind === 'string' && (value as HeldLink).kind !== '' && typeof (value as HeldLink).url === 'string' && HTTP.test((value as HeldLink).url);

/** The held links with `link` added to session `id`'s; as they were for an empty id, a link that is not one (`isHeldLink`), or one it holds already. */
export function withHeldLink(held: Readonly<HeldLinksById>, id: string, link: HeldLink): HeldLinksById {
  const links = held[id] ?? [];
  if (id === '' || !isHeldLink(link) || links.some((each) => each.kind === link.kind && each.url === link.url)) return { ...held };
  return { ...held, [id]: [...links, { kind: link.kind, url: link.url }] };
}

/** The stored held links, each kept only where it is one (`isHeldLink`), and a session left with none dropped. */
export function heldLinksOf(raw: unknown): HeldLinksById {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  const held: HeldLinksById = {};
  for (const [id, list] of Object.entries(raw)) {
    const links = (Array.isArray(list) ? (list as unknown[]) : []).filter(isHeldLink).map((link) => ({ kind: link.kind, url: link.url }));
    if (links.length > 0) held[id] = links;
  }
  return held;
}
