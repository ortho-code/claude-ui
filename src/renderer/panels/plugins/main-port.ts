import { windowEnd, type MainMessage, type WindowEnd } from '../../../shared/plugins/main-protocol';
import { PLUGIN_MAIN_MESSAGE, type PluginWindow } from '../../../shared/plugins/window';
import type { AppApi } from './app-api';
import { mainStopped } from './guard';
import { hold } from './registry';

/**
 * A PLUGIN'S WINDOW CODE CALLING ITS MAIN-SIDE CODE: the port asked of main on the first call, held for the plugin so it closes as the plugin goes, which ends its worker.
 * Its main code stopping, or the host running it, fails every call waiting and is said (`mainStopped`); a port is asked afresh at once where the plugin listens to its main code, else on its next call, and its `onRestart` listeners are told once the main code there says it is ready.
 * A second stop within a minute leaves its main code stopped until the app starts again or the plugin is loaded again, every call failing at once, while its window code goes on.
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

/** Plugin `name`'s end over `port`, held for the plugin, which its host stopping ends as its main code's own stop would. */
function endOver(name: string, port: MessagePort): WindowEnd {
  hold(name, () => port.close());
  let deliver: (message: MainMessage) => void = () => undefined;
  port.onmessage = (event: MessageEvent<MainMessage>) => deliver(event.data);
  const ends = windowEnd({ send: (message) => port.postMessage(message), listen: (heard) => (deliver = heard) });
  stoppedHeard.set(name, (reason) => deliver({ type: 'ended', reason }));
  return ends;
}

/** `app.main` for `plugin`: its calls and its events, over a port asked for on first use; `call` runs a listener of the plugin's guarded. */
export function mainOf(plugin: PluginWindow, call: <A extends unknown[]>(where: string, fn: (...args: A) => void) => (...args: A) => void): AppApi['main'] {
  let end: Promise<WindowEnd> | null = null;
  /** What the plugin listens for, attached to each port asked for, the first and those after its main code stopped. */
  const listening = new Map<{ event: string; fn: (...args: unknown[]) => void }, () => void>();
  /** Who hears that its main code started again after it stopped. */
  const restarted = new Set<() => void>();
  /** Why its main code stays stopped while this code is loaded, null while it runs. */
  let stoppedForGood: string | null = null;
  /** Whether its main code stopped and has not said it is ready again since. */
  let afterStop = false;
  const opened = (): Promise<WindowEnd> => {
    if (!plugin.main) return Promise.reject(new Error(`${plugin.name} has no main-side code: its manifest names no main.`));
    if (stoppedForGood !== null) return Promise.reject(new Error(stoppedForGood));
    hearStops();
    end ??= portOf(plugin.name).then((port) => {
      const ends = endOver(plugin.name, port);
      for (const listener of listening.keys()) listening.set(listener, ends.on(listener.event, listener.fn));
      // Told only by main code that started, so a port main refuses tells the plugin nothing.
      ends.onReady(() => {
        if (!afterStop) return;
        afterStop = false;
        restarted.forEach((fn) => fn());
      });
      ends.onEnded((reason) => {
        end = null;
        port.close();
        afterStop = true;
        if (mainStopped(plugin.name, reason)) {
          stoppedForGood = `${plugin.name}'s main code stopped twice within a minute, so it stays stopped until the app starts again or the plugin is loaded again.`;
          return;
        }
        if (listening.size > 0 || restarted.size > 0) void opened();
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
      // The port attaches it as it arrives, or at once where one is open already; main code stopped for good has nothing to hear, which was said as it stopped.
      opened().then(
        (ends) => {
          if (listening.has(listener)) {
            listening.get(listener)?.();
            listening.set(listener, ends.on(event, listener.fn));
          }
        },
        () => undefined,
      );
      return hold(plugin.name, () => {
        listening.get(listener)?.();
        listening.delete(listener);
      });
    },
    onRestart: (fn) => {
      const heard = call('hearing its main code start again', fn);
      restarted.add(heard);
      return hold(plugin.name, () => restarted.delete(heard));
    },
  };
}
