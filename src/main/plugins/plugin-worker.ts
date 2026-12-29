import { Worker } from 'node:worker_threads';
import type { RelayWorker } from './host-relay';

/** What a plugin's worker is started with: the plugin's name, its main-side module, and its data folder. */
export interface PluginStart {
  name: string;
  entry: string;
  data: string;
}

/** Start a worker thread running `start`'s main-side code by `workerFile`, the built `worker-entry.ts`, with the environment `env`. */
export function startWorker(workerFile: string, start: PluginStart, env: NodeJS.ProcessEnv): RelayWorker {
  const worker = new Worker(workerFile, { workerData: start, name: start.name, env });
  // What the plugin's code throws, in `activate` or later, ends its worker alone: heard here, it would otherwise end the process and every plugin's main code with it.
  let error: string | null = null;
  worker.on('error', (thrown: Error) => (error = thrown.message));
  return {
    send: (message) => worker.postMessage(message),
    listen: (heard) => worker.on('message', heard),
    onExit: (heard) => worker.on('exit', (code) => heard(error ?? `exit code ${code}`)),
    terminate: () => void worker.terminate(),
  };
}
