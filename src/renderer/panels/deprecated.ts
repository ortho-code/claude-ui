/**
 * What the window says of a folder of the config folder that is going, while it is still read: what it holds, and how each moves into a plugin, listed in the plugin's `field` and named after the plugin.
 * One wording for each such folder, so they read alike.
 */
export function goingNote(folder: string, field: string, names: readonly string[]): string {
  const each = names.length === 1 ? names[0]! : `${names.slice(0, -1).join(', ')} and ${names.at(-1)!}`;
  return `${folder} still works but is going: move ${each} each into a plugin, list it in that plugin’s ${field}, and name it <vendor>/<plugin>/${names.length === 1 ? names[0]! : '<name>'} in the layout.`;
}

/**
 * What the window says of `field` in the layout naming views by the bare ids an older build gave them, each with the id it has now: still read so, until a later release.
 */
export function movedViewNote(field: string, moved: readonly { from: string; to: string }[]): string {
  const list = (ids: readonly string[]): string => (ids.length === 1 ? ids[0]! : `${ids.slice(0, -1).join(', ')} and ${ids.at(-1)!}`);
  const one = moved.length === 1;
  return `${field} names ${list(moved.map(({ from }) => `"${from}"`))} by the id${one ? '' : 's'} the app gave ${one ? 'it' : 'them'}, which still work${one ? 's' : ''} but ${one ? 'is' : 'are'} going: name ${one ? 'it' : 'them'} ${list(moved.map(({ to }) => `"${to}"`))} in the layout.`;
}

/** What a list panel says while a row's `session` names a page by the field from before `link`, which is read as the link of kind `kind` it stands for, until a later release. */
export const prGoingNote = (kind: string): string => `A row’s session still works with pr but it is going: give the page as "link": { "kind": "${kind}", "url": … } instead.`;

/**
 * What a `command` panel giving `script` says while that option still runs: a script of the config folder moves into a plugin as a panel type of kind `command`; one under `~/` or at an absolute path becomes a command line, which runs it the same way, in the panel's folder through your login shell.
 */
export function scriptGoingNote(script: string): string {
  const fixed = script.startsWith('/') || script === '~' || script.startsWith('~/');
  const instead = fixed ? `give it as "command": "${script}" instead, which runs it the same way` : `move ${script} into a plugin as a panel type of kind command, list its folder in that plugin’s panels, and name it <vendor>/<plugin>/<folder> in the layout`;
  return `script still works but is going: ${instead}.`;
}
