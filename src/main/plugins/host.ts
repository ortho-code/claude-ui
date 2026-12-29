import { mkdirSync } from 'node:fs';
import * as path from 'node:path';
import { ipcMain, MessageChannelMain, utilityProcess, type MessagePortMain, type UtilityProcess, type WebContents } from 'electron';
import { pluginHostFile } from '../built-files';
import { log } from '../logs/log';
import { pluginDataDir } from '../paths';
import { pluginsInForceNow } from './in-force';
import { answerAsk } from './app-asks';
import { isAgain } from '../../shared/plugins/again';
import type { AppAsk, AppReply, MainMessage } from '../../shared/plugins/main-protocol';

/**
 * THE PLUGINS' MAIN-SIDE CODE, run in one host process, started when a plugin's window code first uses `app.main` (host-entry.ts).
 * Each call for a plugin's port makes a channel: one end to the window that asked, the other to the host, which relays it to the plugin's worker.
 * A host that stops is said in the log, the windows holding its ports told, and it is started again on the next ask; a second stop within a minute leaves every plugin's main code stopped until a plugin is loaded again, one in force comes, goes or changes (`letHostStart`) or the app starts again, and an ask is answered with a port saying so.
 */

let host: UtilityProcess | null = null;
/** When the host last stopped, since a plugin last started afresh. */
let lastStop: number | undefined;
/** Whether it stopped twice within a minute, after which no plugin's main code runs. */
let stoppedForGood = false;

/** Let the host start again after it stopped for good, as a plugin starts afresh. */
export function letHostStart(): void {
  lastStop = undefined;
  stoppedForGood = false;
}

function running(): UtilityProcess | null {
  if (host) return host;
  if (stoppedForGood) return null;
  const child = utilityProcess.fork(pluginHostFile, [], { serviceName: 'claude-ui plugins' });
  child.on('exit', (code) => {
    if (host !== child) return;
    host = null;
    const now = Date.now();
    stoppedForGood = isAgain(lastStop, now);
    lastStop = now;
    // Its ports went with it: each window holding one hears that its plugin's main code stopped, which fails its waiting calls and has it ask afresh.
    for (const [name, windows] of holders) for (const contents of windows) if (!contents.isDestroyed()) contents.send('plugins:main-stopped', name, `the plugins' host stopped (exit code ${code})`);
    holders.clear();
    log('warn', 'plugin', `the plugins' host stopped (exit code ${code})${stoppedForGood ? ', a second time within a minute, so no plugin\'s main code runs until a plugin is loaded again, the plugins change or the app starts again' : ''}`);
  });
  // A line a plugin's main code logs, said with the plugin, and what it asks the app, answered.
  child.on('message', (message: { log?: { level: 'info' | 'warn' | 'error'; message: string; plugin: string }; ask?: AppAsk & { plugin: string } }) => {
    if (message.log) log(message.log.level, 'plugin', `${message.log.plugin}: ${message.log.message}`);
    const { ask } = message;
    if (ask) {
      // A host that stopped while main was answering has no worker left waiting, so the answer goes nowhere rather than to a process that is gone.
      const reply = (answer: Omit<AppReply, 'type' | 'id'>): void => {
        if (host === child) child.postMessage({ answer: { type: 'app-answer', id: ask.id, ...answer } });
      };
      answerAsk(ask.plugin, ask).then(
        (value) => reply({ value }),
        (error: unknown) => reply({ error: error instanceof Error ? error.message : String(error) }),
      );
    }
  });
  host = child;
  return child;
}

/** The windows holding a port to some plugin's main code, by the plugin's name, told when the host stops, since the ports it held go with it. */
const holders = new Map<string, Set<WebContents>>();

/** A port whose other end says at once that no main code answers it, and why. */
function refused(reason: string): MessagePortMain {
  const { port1, port2 } = new MessageChannelMain();
  port2.start();
  port2.postMessage({ type: 'ended', reason, refused: true } satisfies MainMessage);
  return port1;
}

/** Answer a window's ask for a plugin's port, `plugins:main`, with the port, `plugins:main-port`; a plugin not in force, with no main code, or with no host left gets a port that says so. */
export function registerPluginHost(): void {
  ipcMain.on('plugins:main', (event, name: unknown) => {
    if (typeof name !== 'string') return;
    const plugin = pluginsInForceNow().find((each) => each.name === name);
    const child = plugin?.manifest.main ? running() : null;
    let port: MessagePortMain;
    if (!plugin?.manifest.main) port = refused(`${name} is not in use, or has no main code`);
    else if (!child) port = refused("the plugins' host stopped twice within a minute, so no plugin's main code runs until a plugin is loaded again, the plugins change or the app starts again");
    else {
      const channel = new MessageChannelMain();
      const data = path.join(pluginDataDir, name);
      mkdirSync(data, { recursive: true });
      child.postMessage({ name, entry: path.join(plugin.dir, plugin.manifest.main.entry), data }, [channel.port2]);
      port = channel.port1;
      holders.set(name, (holders.get(name) ?? new Set()).add(event.sender));
    }
    event.sender.postMessage('plugins:main-port', name, [port]);
  });
}
