import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { commandFile } from '../built-files';
import { REQUESTS_VARIABLE } from '../../shared/command';
import { errorText, log } from '../logs/log';
import { shellQuote } from '../pty/shell';

/** The variable a session's terminal gets the launcher's folder in, which its shell puts first on `PATH` once its own rc files have set it (terminal.ts). */
export const BIN_VARIABLE = 'CLAUDE_UI_BIN';

/** The launcher's name, which is what is typed. */
const NAME = 'claude-ui';

/**
 * The script that starts `cli` on the app's own Node, asking the app that wrote it through `requests`.
 * An AppImage's binary is there only while the app runs, so one that is gone says so rather than fail as a missing file.
 */
export const launcherScript = (node: string, cli: string, requests: string): string => `#!/bin/sh
# Written by claude-ui each time it starts: the claude-ui command, which asks this copy of the app.
if [ ! -x ${shellQuote(node)} ]; then
  echo 'claude-ui did not answer. Is it running?' >&2
  exit 3
fi
ELECTRON_RUN_AS_NODE=1 ${REQUESTS_VARIABLE}=${shellQuote(requests)} exec ${shellQuote(node)} ${shellQuote(cli)} "$@"
`;

/** Write the launcher into `bin`, afresh at each start, since an update moves what it names; one that cannot be written is logged, and the app starts without it. */
export async function writeLauncher(bin: string, requests: string): Promise<void> {
  try {
    await fs.mkdir(bin, { recursive: true });
    await fs.writeFile(path.join(bin, NAME), launcherScript(process.execPath, commandFile, requests), { mode: 0o755 });
  } catch (error) {
    log('warn', 'command', `the claude-ui command could not be written: ${errorText(error)}`);
  }
}
