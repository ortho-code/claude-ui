import type { AppApi } from '@ortho-code/claude-ui-plugin-kit/app';
import { windowEnd, type MainMessage, type WindowEnd } from '../../../shared/plugins/main-protocol';
import { PLUGIN_MAIN_MESSAGE, type PluginWindow } from '../../../shared/plugins/window';
import { forgetRefusal, mainRefused, mainRuns, mainStopped } from './guard';
import { hold } from './registry';

/**
 * A PLUGIN'S WINDOW CODE CALLING ITS MAIN-SIDE CODE: the port asked of main on the first call, held for the plugin so it closes as the plugin goes, which ends its worker.
 * Its main code stopping, or the host running it, fails every call waiting and is said (`mainStopped`); a port is asked afresh at once where the plugin listens to its main code, else on its next call, and its `onRestart` listeners are told once the main code there says it is ready.
 * A port main refuses is said too (`mainRefused`), but is no stop: it is asked again on the next call, and where the plugin listens, once main tells of the plugins again (`askRefusedAgain`).
 * A second stop within a minute leaves its main code stopped until the app starts again or the plugin is loaded again, every call failing at once, while its window code goes on.
 */

/** Who hears that a plugin's main code stopped with its host, by the plugin's name. */
const stoppedHeard = new Map<string, (reason: string) => void>();
/** How to ask again for the main code of each plugin that listens to it and was refused, by the plugin's name. */
const refused = new Map<string, () => void>();
/** How often main told of the plugins, so a refusal from before the last time is known for one. */
let tellings = 0;
let listening = false;

/** Ask again for each main code that was refused while its plugin listens to it. */
export function askRefusedAgain(): void {
  tellings++;
  const asks = [...refused.values()];
  refused.clear();
  for (const ask of asks) ask();
}

function hearStops(): void {
  if (listening) return;
  listening = true;
  window.claudeUi.onPluginMainStopped((name, reason) => stoppedHeard.get(name)?.(reason));
}

/** The port to plugin `name`'s main code, once main has sent it; one arriving once the plugin is `gone` is closed, and rejects. */
function portOf(name: string, gone: () => boolean): Promise<MessagePort> {
  return new Promise((resolve, reject) => {
    const heard = (event: MessageEvent): void => {
      const data = event.data as Record<string, unknown> | null;
      const [port] = event.ports;
      if (data?.[PLUGIN_MAIN_MESSAGE] !== name || !port) return;
      window.removeEventListener('message', heard);
      if (!gone()) {
        resolve(port);
        return;
      }
      port.close();
      reject(new Error(`${name} is taken out.`));
    };
    window.addEventListener('message', heard);
    window.claudeUi.openPluginMain(name);
  });
}

/** Plugin `name`'s end over `port`, which its host stopping ends as its main code's own stop would, and `close`, after which it hears of neither. */
function endOver(name: string, port: MessagePort): { ends: WindowEnd; close: () => void } {
  let deliver: (message: MainMessage) => void = () => undefined;
  port.onmessage = (event: MessageEvent<MainMessage>) => deliver(event.data);
  const ends = windowEnd({ send: (message) => port.postMessage(message), listen: (heard) => (deliver = heard) });
  const hostStopped = (reason: string): void => deliver({ type: 'ended', reason });
  stoppedHeard.set(name, hostStopped);
  return {
    ends,
    close: () => {
      port.close();
      if (stoppedHeard.get(name) === hostStopped) stoppedHeard.delete(name);
    },
  };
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
  /** Whether the plugin was taken out, after which a port on its way is closed as it arrives. */
  let gone = false;
  let letGo = (): void => undefined;
  hold(plugin.name, () => {
    gone = true;
    letGo();
    refused.delete(plugin.name);
    forgetRefusal(plugin.name);
  });
  const askAgain = (): void => {
    if (listening.size > 0 || restarted.size > 0) opened().catch(() => undefined);
  };
  const opened = (): Promise<WindowEnd> => {
    if (!plugin.main) return Promise.reject(new Error(`${plugin.name} has no main-side code: its manifest names no main.`));
    if (stoppedForGood !== null) return Promise.reject(new Error(stoppedForGood));
    hearStops();
    const askedAt = tellings;
    end ??= portOf(plugin.name, () => gone).then((port) => {
      const { ends, close } = endOver(plugin.name, port);
      letGo = close;
      for (const listener of listening.keys()) listening.set(listener, ends.on(listener.event, listener.fn));
      // Told only by main code that started, so a port main refuses tells the plugin nothing.
      ends.onReady(() => {
        mainRuns(plugin.name);
        if (!afterStop) return;
        afterStop = false;
        restarted.forEach((fn) => fn());
      });
      ends.onEnded((reason, wasRefused) => {
        end = null;
        letGo();
        if (wasRefused) {
          mainRefused(plugin.name, reason);
          if (askedAt === tellings) refused.set(plugin.name, askAgain);
          else askAgain();
          return;
        }
        afterStop = true;
        if (mainStopped(plugin.name, reason)) {
          stoppedForGood = `${plugin.name}'s main code stopped twice within a minute, so it stays stopped until the app starts again or the plugin is loaded again.`;
          return;
        }
        askAgain();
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
