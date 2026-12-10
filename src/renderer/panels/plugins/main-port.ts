import { windowEnd, type MainMessage, type WindowEnd } from '../../../shared/plugins/main-protocol';
import { PLUGIN_MAIN_MESSAGE, type PluginWindow } from '../../../shared/plugins/window';
import type { AppApi } from './app-api';
import { threw } from './guard';
import { hold } from './registry';

/**
 * A PLUGIN'S WINDOW CODE CALLING ITS MAIN-SIDE CODE: the port asked of main on the first call, held for the plugin so it closes as the plugin goes, which ends its worker.
 * Its main code stopping, or the host running it, fails every call waiting, counts as a throw of the plugin's, said and counted as one, and has the next use ask for a port afresh.
 */

/** Who hears that a plugin's main code stopped with its host, by the plugin's name. */
const stoppedHeard = new Map<string, (reason: string) => void>();
let listening = false;

function hearStops(): void {
  if (listening) return;
  listening = true;
  window.claudeUi.onPluginMainStopped((name, reason) => stoppedHeard.get(name)?.(reason));
}

/** The port to plugin `name`'s main code, once main has sent it. */
function portOf(name: string): Promise<MessagePort> {
  return new Promise((resolve) => {
    const heard = (event: MessageEvent): void => {
      const data = event.data as Record<string, unknown> | null;
      const [port] = event.ports;
      if (data?.[PLUGIN_MAIN_MESSAGE] !== name || !port) return;
      window.removeEventListener('message', heard);
      resolve(port);
    };
    window.addEventListener('message', heard);
    window.claudeUi.openPluginMain(name);
  });
}

/** `app.main` for `plugin`: its calls and its events, over a port asked for on first use; `call` runs a listener of the plugin's guarded. */
export function mainOf(plugin: PluginWindow, call: <A extends unknown[]>(where: string, fn: (...args: A) => void) => (...args: A) => void): AppApi['main'] {
  let end: Promise<WindowEnd> | null = null;
  /** What the plugin listens for, attached to each port asked for, the first and those after its main code stopped. */
  const listening = new Map<{ event: string; fn: (...args: unknown[]) => void }, () => void>();
  const opened = (): Promise<WindowEnd> => {
    if (!plugin.main) return Promise.reject(new Error(`${plugin.name} has no main-side code: its manifest names no main.`));
    hearStops();
    end ??= portOf(plugin.name).then((port) => {
      hold(plugin.name, () => port.close());
      let deliver: (message: MainMessage) => void = () => undefined;
      port.onmessage = (event: MessageEvent<MainMessage>) => deliver(event.data);
      const ends = windowEnd({ send: (message) => port.postMessage(message), listen: (heard) => (deliver = heard) });
      // Its host stopping ends it as its own stop would.
      stoppedHeard.set(plugin.name, (reason) => deliver({ type: 'ended', reason }));
      for (const listener of listening.keys()) listening.set(listener, ends.on(listener.event, listener.fn));
      ends.onEnded((reason) => {
        end = null;
        port.close();
        threw(plugin.name, 'its main code', new Error(reason));
      });
      return ends;
    });
    return end;
  };
  return {
    call: async (method, ...args) => (await opened()).call(method, ...args),
    on: (event, fn) => {
      const listener = { event, fn: call(`hearing ${event} from its main code`, fn) };
      listening.set(listener, () => undefined);
      // The port attaches it as it arrives, or at once where one is open already.
      void opened().then((ends) => {
        if (listening.has(listener)) {
          listening.get(listener)?.();
          listening.set(listener, ends.on(event, listener.fn));
        }
      });
      return hold(plugin.name, () => {
        listening.get(listener)?.();
        listening.delete(listener);
      });
    },
  };
}
