/**
 * THE MARKS THE PLUGINS IN FORCE DRAW ON A SESSION, by full name, as their manifests list them: what a section's `hides` may name beside the app's own marks and the kinds', checked before any plugin's window code loads.
 * Given by whatever starts a process, as the kinds are; none until then.
 */
let registered: readonly string[] = [];

/** The marks, from now on; a second call replaces the first. */
export function registerMarkNames(names: readonly string[]): void {
  registered = names;
}

/** The marks given last. */
export const markNames = (): readonly string[] => registered;
