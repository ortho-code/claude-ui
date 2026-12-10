/**
 * WHAT EACH PLUGIN REGISTERED, as the function taking each registration back again, so the app takes back everything a plugin left behind when it goes, whether or not the plugin cleaned up after itself.
 */

const held = new Map<string, (() => void)[]>();

/** Keep `dispose` for plugin `plugin`, and answer a function that calls it once, early, and lets it go. */
export function hold(plugin: string, dispose: () => void): () => void {
  let done = false;
  const once = (): void => {
    if (done) return;
    done = true;
    const list = held.get(plugin);
    if (list) held.set(plugin, list.filter((each) => each !== once));
    dispose();
  };
  held.set(plugin, [...(held.get(plugin) ?? []), once]);
  return once;
}

/** Take back everything plugin `plugin` still holds, the last registered first; a disposal that throws does not keep the others from running. */
export function releaseAll(plugin: string): void {
  const list = held.get(plugin) ?? [];
  held.delete(plugin);
  for (const dispose of list.reverse()) {
    try {
      dispose();
    } catch (error) {
      console.error(error);
    }
  }
}
