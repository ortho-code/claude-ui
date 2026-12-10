import * as path from 'node:path';
import { Worker } from 'node:worker_threads';
import type { MainMessage } from '../../shared/plugins/main-protocol';
import { relay } from './host-relay';

/**
 * THE PLUGINS' HOST, Electron's utility process, one for every plugin with main-side code: main hands it a plugin's port, and it runs that plugin's code in a worker thread of its own, relaying the port to it.
 * A busy loop in one plugin stops only that plugin's worker; only a crash of the host itself takes the others with it.
 */

/** What main hands the host with a plugin's port: the plugin's name, its module, and its data folder. */
interface Start {
  name: string;
  entry: string;
  data: string;
}

process.parentPort.on('message', (event) => {
  const start = event.data as Start;
  const [port] = event.ports;
  if (!port) return;
  const relayed = relay(
    { send: (message) => port.postMessage(message), listen: (heard) => port.on('message', (message) => heard(message.data as MainMessage)) },
    () => {
      const worker = new Worker(path.join(__dirname, 'worker-entry.js'), { workerData: start, name: start.name });
      // What the plugin's code throws, in `activate` or later, ends its worker alone: heard here, it would otherwise end the host and every plugin's main code with it.
      let error: string | null = null;
      worker.on('error', (thrown: Error) => (error = thrown.message));
      return {
        send: (message) => worker.postMessage(message),
        listen: (heard) => worker.on('message', heard),
        onExit: (heard) => worker.on('exit', (code) => heard(error ?? `exit code ${code}`)),
        terminate: () => void worker.terminate(),
      };
    },
    // Main writes the app's log; the host hands it what the plugin's code logs, said with the plugin.
    (line) => process.parentPort.postMessage({ log: { ...line, plugin: start.name } }),
  );
  // The window lets go of the port as the plugin goes, switched off or its code changed.
  port.on('close', () => relayed.stop());
  port.start();
});
