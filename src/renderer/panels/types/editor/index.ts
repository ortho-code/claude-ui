import { element } from '../../../ui/dom';
import type { MountedPanel, PanelType } from '../../contract';
import { optionsOf } from '../../options';
import { optionProblems } from '../../../../shared/options';
import { EditorPanel } from './panel';

/**
 * The `editor` type: where the Editor docks beside the terminal, taking no room while it is not docked or nothing is open in it.
 * Placed at most once, and added as a column right after the one holding the terminal area when the layout leaves it out; `"hidden": true` on its entry means the Editor never docks, and opens as a drawer over the terminal area only.
 * An entry with a mistake in its options says so in its place and never docks either.
 */
export const editorType: PanelType = {
  name: 'editor',
  options: [],
  exactlyOne: [],
  icon: 'file',
  bare: true,
  addedBeside: 'claude',
  defaultTitle: () => 'Editor',
  mount: (slot, host) => {
    const problems = optionProblems(optionsOf(slot.entry), editorType);
    if (problems.length === 0) return new EditorPanel(host);
    host.setProblems(problems);
    return refused();
  },
};

/** What mounts in the place of an entry whose options are wrong: nothing but its problems, which the host draws. */
const refused = (): MountedPanel => ({
  el: element('div', 'panel-body'),
  refresh: () => {},
  contextChanged: () => {},
  setVisible: () => {},
  recheck: () => {},
  unmount: () => {},
});
