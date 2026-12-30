import { session, type WebContents } from 'electron';
import type { KindPage } from '@ortho-code/claude-ui-plugin-kit';
import { errorText, log } from '../logs/log';

/**
 * WHERE THE APP'S WINDOWS CAN CONNECT TO: the hosts a page shown in the Editor may load from, and nowhere else.
 * The content security policies refuse requests, but Chromium has none for WebRTC, by which code in a window, or a page in the Editor, could send what it reads anywhere.
 * So WebRTC is kept to what goes through the session's proxy, and that proxy leads nowhere but for the hosts let past.
 * The app's own code does not connect through a window, and Node's requests, a plugin's main code's among them, do not go by these rules.
 */

/** A proxy nothing answers at: the discard port of this machine. */
const NOWHERE = 'PROXY 127.0.0.1:9';

/** Where Chromium fetches the spelling dictionary of a language the first time it checks one; it sends the download on to other hosts under the same domain. */
const DICTIONARIES = { origin: 'https://redirector.gvt1.com', domain: '.gvt1.com' };

/** The origins let past, by their host, kept for the run. */
const past = new Map<string, string>();

/** Keep the WebRTC of a window to what goes through the session's proxy, which UDP does not. */
export function keepWebRtcIn(contents: WebContents): void {
  contents.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
}

/** Have the windows connect to nowhere but the spelling dictionaries, until a page's hosts are let past. */
export const closeNetwork = (): Promise<void> => applyRules();

/** Let the windows connect to the hosts `page` declares too, before a page of its kind loads. */
export function letPast(page: KindPage): Promise<void> {
  for (const host of [...page.scripts, ...page.styles, ...page.fonts]) {
    const { hostname, origin } = new URL(host);
    past.set(hostname, origin);
  }
  return applyRules();
}

/** How the system goes to `origin`, asked of a session left at the system's own proxy settings, since the windows' is not. */
const systemWay = (origin: string): Promise<string> => session.fromPartition('system-proxy').resolveProxy(origin);

/** Put the rules in force: the system's way to each host let past, as it is now, and nowhere for every other. */
async function applyRules(): Promise<void> {
  try {
    const dictionaries = await systemWay(DICTIONARIES.origin);
    const ways = Object.fromEntries(await Promise.all([...past].map(async ([host, origin]) => [host, await systemWay(origin)] as const)));
    const script = `const ways = ${JSON.stringify(ways)};
function FindProxyForURL(url, host) {
  if (host.endsWith(${JSON.stringify(DICTIONARIES.domain)})) return ${JSON.stringify(dictionaries)};
  return Object.hasOwn(ways, host) ? ways[host] : ${JSON.stringify(NOWHERE)};
}`;
    await session.defaultSession.setProxy({ mode: 'pac_script', pacScript: `data:application/x-ns-proxy-autoconfig;base64,${Buffer.from(script).toString('base64')}` });
  } catch (error) {
    log('error', 'window', `where the windows can connect to could not be set: ${errorText(error)}`);
  }
}
