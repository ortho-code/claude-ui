import type { RunSpec } from './runs';

/**
 * How a JavaScript file runs on the app's own Node: Electron's binary with `ELECTRON_RUN_AS_NODE`, so no Node need be installed and every machine runs one version; what it prints on stdout is its output, and its stderr apart.
 * The ONE way the app runs a script on its Node, for a plugin's links and its panels alike.
 */
export function nodeScript(script: string): Pick<RunSpec, 'file' | 'args' | 'stdio' | 'pipes'> & { env: Record<string, string> } {
  return {
    file: process.execPath,
    args: [script],
    env: { ELECTRON_RUN_AS_NODE: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
    pipes: [
      [1, 'output'],
      [2, 'stderr'],
    ],
  };
}
