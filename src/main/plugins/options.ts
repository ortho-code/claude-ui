import { log } from '../logs/log';
import { optionProblems, optionValues } from '../../shared/options';
import type { PluginChanges } from '../../shared/plugins/settings';
import type { LoadedPlugin } from './runs';

/** What the last lines about plugins' options said, so only a change is logged. */
let lastSaid = '';

/**
 * Each plugin with its options as `plugins` in the settings gives them by its name, checked against what it declares (`optionProblems`), as the strings its script is handed, and its revision marked with them.
 * Each option is used or left out on its own, as each entry of a setting changed by id is (decided 2026-12-07), so one mistake leaves the script its default for that option alone; the log names each.
 */
export function withOptions(plugins: readonly LoadedPlugin[], settings: PluginChanges): LoadedPlugin[] {
  const said: string[] = [];
  const given = plugins.map((plugin) => {
    const decl = { name: plugin.name, owner: 'plugin', options: plugin.manifest.options, exactlyOne: [] };
    const kept: Record<string, unknown> = {};
    for (const [name, value] of Object.entries(settings[plugin.name]?.options ?? {})) {
      const problems = optionProblems({ [name]: value }, decl);
      if (problems.length === 0) kept[name] = value;
      else said.push(...problems.map((problem) => `plugins.${plugin.name}.options in settings.json: ${problem}`));
    }
    const options = optionValues(plugin.manifest.options, kept);
    // Part of what the plugin is now, so a changed option hands it every session again, as a changed script does.
    const revision = Object.keys(options).length === 0 ? plugin.revision : `${plugin.revision}+${JSON.stringify(options)}`;
    return { ...plugin, options, revision };
  });
  if (said.join('\n') !== lastSaid) for (const line of said) log('warn', 'plugin', line);
  lastSaid = said.join('\n');
  return given;
}
