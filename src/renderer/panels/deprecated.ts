/**
 * What the window says of a folder of the config folder that is going, while it is still read: what it holds, and how each moves into a plugin, listed in the plugin's `field` and named after the plugin.
 * One wording for each such folder, so they read alike.
 */
export function goingNote(folder: string, field: string, names: readonly string[]): string {
  const each = names.length === 1 ? names[0]! : `${names.slice(0, -1).join(', ')} and ${names.at(-1)!}`;
  return `${folder} still works but is going: move ${each} each into a plugin, list it in that plugin’s ${field}, and name it <vendor>/<plugin>/${names.length === 1 ? names[0]! : '<name>'} in the layout.`;
}
