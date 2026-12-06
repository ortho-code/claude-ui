import type { LoadedPlugin } from './runs';

/**
 * Which plugins can be in force, by what they require: a plugin is in force only while every plugin it requires is, and each kind it adds to is one of theirs.
 * The plugins come out with each required plugin before the plugins requiring it, otherwise in the order they were read, and each one with the kinds it adds to as their plugins declare them.
 * Pure, and tested per rule.
 */

/** A plugin left out, and why, one sentence for the log. */
export interface LeftOut {
  name: string;
  why: string;
}

export interface Required {
  inForce: LoadedPlugin[];
  leftOut: LeftOut[];
}

/** `all` the plugins read, in the order read, less those switched off by name. */
export function byRequirements(all: readonly LoadedPlugin[], switchedOff: ReadonlySet<string>): Required {
  const read = new Map(all.map((plugin) => [plugin.name, plugin]));
  const inForce: LoadedPlugin[] = [];
  const placed = new Set<string>();
  const leftOut = new Map<string, string>();
  const why = (plugin: LoadedPlugin): string | null => {
    for (const name of plugin.manifest.requires) {
      if (!read.has(name)) return `it requires ${name}, which no plugin is named`;
      if (switchedOff.has(name)) return `it requires ${name}, which is switched off`;
      if (leftOut.has(name)) return `it requires ${name}, which is left out`;
    }
    return null;
  };
  let pending = all.filter((plugin) => !switchedOff.has(plugin.name));
  // Each pass places the plugins whose requirements are all placed, or leaves out those that cannot be, until a pass changes nothing.
  for (let changed = true; changed; ) {
    changed = false;
    const still: LoadedPlugin[] = [];
    for (const plugin of pending) {
      const problem = why(plugin);
      if (problem !== null) {
        leftOut.set(plugin.name, problem);
        changed = true;
      } else if (plugin.manifest.requires.every((name) => placed.has(name))) {
        const added = addedKinds(plugin, inForce);
        if (typeof added === 'string') leftOut.set(plugin.name, added);
        else {
          inForce.push({ ...plugin, added });
          placed.add(plugin.name);
        }
        changed = true;
      } else still.push(plugin);
    }
    pending = still;
  }
  // What is left waits, directly or through others, on plugins that require each other in a loop, none of which can come first.
  for (const plugin of pending) leftOut.set(plugin.name, `it requires ${plugin.manifest.requires.filter((name) => !placed.has(name)).join(', ')}, and plugins that require each other in a loop are left out`);
  return { inForce, leftOut: [...leftOut].map(([name, reason]) => ({ name, why: reason })) };
}

/** The kinds `plugin` adds links to, from the plugins it requires that are in force; or why one of them is no kind of theirs. */
function addedKinds(plugin: LoadedPlugin, inForce: readonly LoadedPlugin[]): LoadedPlugin['added'] | string {
  const theirs = inForce.filter((each) => plugin.manifest.requires.includes(each.name)).flatMap((each) => each.manifest.links.kinds);
  const added: LoadedPlugin['added'] = [];
  for (const id of plugin.manifest.links.adds) {
    const kind = theirs.find((each) => each.id === id);
    if (kind === undefined) return `it adds links to ${id}, which no plugin it requires declares`;
    added.push(kind);
  }
  return added;
}
