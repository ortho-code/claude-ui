import { isLinkReason, type NeedsYouRegistry } from '../../shared/status/needs-you';
import type { PluginLinkIndex } from '../links/plugin-index';
import type { KindManifest } from '@ortho-code/claude-ui-plugin-kit';
import type { KindMarking } from './needs-you-marking';

/**
 * What a plugin's kind adds to marking: a reason names the link by its key, a standing reason is of the link it names, and several of the kind's types started at once lead strongest first, as its standing rules name them, then any other in the order of their ids, as the registry holds them.
 */
function pluginMarking({ id: kind, standing }: KindManifest, registry: NeedsYouRegistry): KindMarking {
  const named = standing.flatMap((rule) => (rule.type === null ? [] : [rule.type]));
  const order = [...new Set([...named, ...registry.types.filter((type) => type.of === kind).map((type) => type.id)])];
  return {
    kind,
    reasonOf: (type, link, _session, at) => ({ type, at, link: { kind, key: link.key } }),
    linkKeyOf: (reason) => (isLinkReason(reason) && reason.link.kind === kind ? reason.link.key : null),
    rank: (type) => order.indexOf(type),
  };
}

/** The marking of every plugin's kind, in the order the plugins declare them. */
export const pluginMarkings = (kinds: readonly KindManifest[], registry: NeedsYouRegistry): KindMarking[] => kinds.map((kind) => pluginMarking(kind, registry));

/** Whether what a plugin knows of a kind's links can be read now: a plugin declares it, and the plugin telling of it can tell. */
export const pluginKindKnown = (index: PluginLinkIndex, kind: string): boolean => index.known.has(kind) && !index.problems.has(kind);
