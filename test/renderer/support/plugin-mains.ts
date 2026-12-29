import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import type { Page } from '@playwright/test';
import { relay } from '../../../src/main/plugins/host-relay';
import { startWorker } from '../../../src/main/plugins/plugin-worker';
import type { MainMessage } from '../../../src/shared/plugins/main-protocol';
import { packed, unpacked } from './carried';

/** The worker the app runs a plugin's main code in, as `npm run build` wrote it. */
const WORKER_FILE = path.resolve(__dirname, '../../../dist/main/plugins/worker-entry.js');

/** A plugin's main code as a check has it run: its module, its data folder, a new one for each boot without, and variables beside this process's own. */
export interface PluginMainRun {
  entry: string;
  data?: string;
  env?: Record<string, string>;
}

/** What the page tells of a plugin's main code: the window asked for its `port`, numbered, or sent `message` over it. */
export interface FromPage {
  plugin: string;
  port: number;
  message?: unknown;
}

/** One start of a plugin's main code. */
interface Running {
  port: number;
  hear(message: MainMessage): void;
  stop(): void;
}

/**
 * THE PLUGINS' MAIN CODE IN THE WINDOW'S CHECKS, run in this process as the app's host runs it: by the app's own relay, in a worker thread of its own, its port carried to the page and back.
 * What fails there without the page showing it, a stop or an error it logs, is handed to `failed`.
 */
export class PluginMains {
  private mains: Record<string, PluginMainRun> = {};
  private readonly running = new Map<string, Running>();
  /** The data folder made for each plugin of this boot, by its name, which its main code finds again when it starts again. */
  private folders = new Map<string, string>();
  /** Every data folder made here, taken away as the check ends. */
  private readonly made: string[] = [];

  private constructor(
    private readonly page: Page,
    private readonly failed: (what: string) => void,
  ) {}

  static async on(page: Page, failed: (what: string) => void): Promise<PluginMains> {
    const mains = new PluginMains(page, failed);
    await page.exposeFunction('__claudeUiMainPort', (from: FromPage) => mains.fromPage(from));
    return mains;
  }

  /** Run `mains`, by the plugin's name, for the page about to load, those of the page before it stopped. */
  serve(mains: Record<string, PluginMainRun>): void {
    this.stop();
    this.mains = mains;
    this.folders = new Map();
  }

  /** Stop every plugin's main code, and take away the data folders made for them. */
  end(): void {
    this.stop();
    for (const folder of this.made.splice(0)) rmSync(folder, { recursive: true, force: true });
  }

  private stop(): void {
    for (const each of this.running.values()) each.stop();
    this.running.clear();
  }

  private fromPage({ plugin, port, message }: FromPage): void {
    if (message !== undefined) {
      const running = this.running.get(plugin);
      if (running?.port === port) running.hear(unpacked(message) as MainMessage);
      return;
    }
    // A window holds one port to a plugin at a time, so asking for another lets go of the one before.
    this.running.get(plugin)?.stop();
    this.running.set(plugin, this.start(plugin, port));
  }

  private start(plugin: string, port: number): Running {
    const { entry, data = this.folderOf(plugin), env = {} } = this.mains[plugin];
    mkdirSync(data, { recursive: true });
    let hear: (message: MainMessage) => void = () => undefined;
    let over = false;
    const toPage = (message: MainMessage): void => {
      if (message.type === 'ended') this.failed(`${plugin}'s main code stopped: ${message.reason}`);
      let sent: unknown;
      try {
        sent = packed(message);
      } catch (error) {
        this.failed(`${plugin}: ${(error as Error).message}`);
        return;
      }
      this.page.evaluate(([name, number, carried]) => window.__claudeUiTest.fromMain(name, number, carried), [plugin, port, sent] as const).catch((error: unknown) => {
        // A page gone hears nothing more, as a window closed does.
        if (!over && !this.page.isClosed()) this.failed(`${plugin}'s main code could not reach the page: ${String(error)}`);
      });
    };
    const relayed = relay({ send: toPage, listen: (heard) => (hear = heard) }, () => startWorker(WORKER_FILE, { name: plugin, entry, data }, { ...process.env, ...env }), {
      onLog: ({ level, message }) => {
        if (level === 'error') this.failed(`${plugin}'s main code logged an error: ${message}`);
      },
      ask: async ({ method, args }) => {
        const answer = await this.page.evaluate(([name, asked, given]) => window.__claudeUiTest.answerAsk(name, { method: asked, args: given }), [plugin, method, args] as const);
        if ('refused' in answer) throw new Error(answer.refused);
        return answer.value;
      },
    });
    return {
      port,
      hear: (message) => hear(message),
      stop: () => {
        over = true;
        relayed.stop();
      },
    };
  }

  private folderOf(plugin: string): string {
    const before = this.folders.get(plugin);
    if (before !== undefined) return before;
    const folder = mkdtempSync(path.join(tmpdir(), 'claude-ui-plugin-main-'));
    this.folders.set(plugin, folder);
    this.made.push(folder);
    return folder;
  }
}
