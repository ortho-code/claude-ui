/**
 * What the window says of a folder of the config folder that is going, while it is still read: what it holds, and how each moves into a plugin, listed in the plugin's `field` and named after the plugin.
 * One wording for each such folder, so they read alike.
 */
export function goingNote(folder: string, field: string, names: readonly string[]): string {
  const each = names.length === 1 ? names[0]! : `${names.slice(0, -1).join(', ')} and ${names.at(-1)!}`;
  return `${folder} still works but is going: move ${each} each into a plugin, list it in that plugin’s ${field}, and name it <vendor>/<plugin>/${names.length === 1 ? names[0]! : '<name>'} in the layout.`;
}

/**
 * What a `command` panel giving `script` says while that option still runs: a script of the config folder moves into a plugin as a panel type of kind `command`; one under `~/` or at an absolute path becomes a command line, which runs it the same way, in the panel's folder through your login shell.
 */
export function scriptGoingNote(script: string): string {
  const fixed = script.startsWith('/') || script === '~' || script.startsWith('~/');
  const instead = fixed ? `give it as "command": "${script}" instead, which runs it the same way` : `move ${script} into a plugin as a panel type of kind command, list its folder in that plugin’s panels, and name it <vendor>/<plugin>/<folder> in the layout`;
  return `script still works but is going: ${instead}.`;
}
