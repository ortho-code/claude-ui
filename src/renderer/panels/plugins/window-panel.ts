import { optionsOf } from '@ortho-code/claude-ui-plugin-kit/app/helpers/experimental';
import type { MountedPanel, PanelSlot } from '@ortho-code/claude-ui-plugin-kit/app';
import { optionProblems } from '../../../shared/options';
import { element } from '../../ui/dom';
import type { PanelHost, PanelType } from '../contract';
import { guarded } from './guard';
import { followPlugin, loaded } from './loader';
import { pluginHostOf } from './panel-host';
import { windowPanelType } from './window-panels';

/**
 * A PANEL A PLUGIN'S WINDOW CODE DRAWS, of a type its `panel.json` declares of kind `window`: the layout knows the type, its title, icon, options and whether it is bare, before any of the plugin's code has loaded, and the plugin draws its panels once it has.
 * Mounting one loads its plugin's code, as an open of something the plugin opens does.
 */

/** A panel of a `window` type of plugin `plugin`: its body at once, drawn by its plugin once the plugin's code has loaded and registered the type; what keeps it from being drawn, `problems` of its manifest among it, said in its place. */
export function mountWindow(slot: PanelSlot, host: PanelHost, type: PanelType, plugin: string | null, manifestProblems: readonly string[]): MountedPanel {
  const el = element('div', 'panel-body plugin-panel');
  let drawn: MountedPanel | null = null;
  let visible = false;
  let gone = false;
  let stopFollowing: () => void = () => undefined;
  /** Draw it with the plugin's code as it is now, or say why it cannot be. */
  const draw = (owner: string, ok: boolean): void => {
    if (gone) return;
    const panel = windowPanelType(type.name);
    if (!panel) {
      host.setProblems([ok ? `${owner}'s window code registers no panel type ${type.name.slice(owner.length + 1)}.` : `${owner}'s window code is not loaded; the line under the window says why.`]);
      return;
    }
    host.setProblems([]);
    drawn = guarded(owner, `drawing a ${type.name} panel`, () => panel.mount(slot, pluginHostOf(host))) ?? null;
    if (!drawn) host.setProblems([`${owner}'s window code could not draw this panel; the line under the window says why.`]);
    else {
      el.replaceChildren(drawn.el);
      if (visible) tell('showing', (panel) => panel.setVisible(true));
    }
  };
  /** Its drawing taken away, its plugin's code going. */
  const undraw = (owner: string): void => {
    if (drawn) guarded(owner, `taking a ${type.name} panel away`, () => drawn?.unmount());
    drawn = null;
    el.replaceChildren();
  };
  const problems = optionProblems(optionsOf(slot.entry), type);
  if (problems.length > 0 || plugin === null) host.setProblems(problems.length > 0 ? problems : [...manifestProblems]);
  else {
    // Drawn again with its plugin's new code, and taken away when the code goes, as its plugin is reloaded or stopped for the run.
    stopFollowing = followPlugin(plugin, (ok) => {
      undraw(plugin);
      if (ok) draw(plugin, true);
      else host.setProblems([`${plugin}'s window code is not loaded; the line under the window says why.`]);
    });
    void loaded(plugin).then((ok) => {
      if (!drawn) draw(plugin, ok);
    });
  }
  /** Tell the panel the plugin drew, guarded as its code. */
  const tell = (what: string, call: (panel: MountedPanel) => void): void => {
    const panel = drawn;
    if (panel && plugin !== null) guarded(plugin, `${what} a ${type.name} panel`, () => call(panel));
  };
  return {
    el,
    refresh: () => tell('refreshing', (panel) => panel.refresh()),
    contextChanged: () => tell('moving', (panel) => panel.contextChanged()),
    setVisible: (now) => {
      visible = now;
      tell('showing', (panel) => panel.setVisible(now));
    },
    recheck: () => tell('checking', (panel) => panel.recheck()),
    sessionsChanged: () => tell('repainting', (panel) => panel.sessionsChanged?.()),
    viewChanged: () => tell('switching the view of', (panel) => panel.viewChanged?.()),
    fullScreenChanged: (on) => tell('filling the window with', (panel) => panel.fullScreenChanged?.(on)),
    unmount: () => {
      gone = true;
      stopFollowing();
      if (plugin !== null) undraw(plugin);
    },
  };
}
