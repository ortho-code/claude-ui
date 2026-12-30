import { pathToFileURL } from 'node:url';
import { parentPort, workerData } from 'node:worker_threads';
import { pluginLogLevel } from '../../shared/helpers/log';
import type { HostApi } from '@ortho-code/claude-ui-plugin-kit';
import { appAsker, mainEnd, type Line, type WorkerLog, type WorkerPong } from '../../shared/plugins/main-protocol';

/**
 * A PLUGIN'S MAIN-SIDE CODE, in a worker thread of its own inside the host: its module imported and `activate(host)` called, the window's calls answered once it has.
 * What it throws, or a rejection it leaves, ends the worker, which the host tells the window of.
 */

const { name, entry, data } = workerData as { name: string; entry: string; data: string };
const port = parentPort;
if (!port) throw new Error('worker-entry runs only as a worker thread');
const line: Line = { send: (message) => port.postMessage(message), listen: (heard) => port.on('message', heard) };
// Answered once the thread is free between two steps of the plugin's work, so only work holding the thread leaves a ping waiting.
port.on('message', (message: { type?: string }) => {
  if (message.type === 'ping') port.postMessage({ type: 'pong' } satisfies WorkerPong);
});

let activated: () => void = () => undefined;
// The window's calls wait in the port until `activate` has registered what answers them.
const window = mainEnd(line, new Promise<void>((resolve) => (activated = resolve)));
const ask = appAsker({ send: (message) => port.postMessage(message), listen: (heard) => port.on('message', heard) });
const host: HostApi = {
  plugin: { name, data },
  window,
  log: (level, message) => port.postMessage({ type: 'log', level: pluginLogLevel(level), message } satisfies WorkerLog),
  bases: { kept: (repoRoot) => ask('bases.kept', repoRoot), keep: (repoRoot, branch, ref) => ask('bases.keep', repoRoot, branch, ref) },
};
void import(pathToFileURL(entry).href).then(async (module: { activate(host: HostApi): unknown }) => {
  await module.activate(host);
  activated();
});
