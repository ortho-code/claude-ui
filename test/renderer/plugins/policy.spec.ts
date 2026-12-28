import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

// What the content security policy of the app's two pages lets a plugin's window code load (docs/plugins.md § What window code can load), asked of each page's own policy on an otherwise empty page, since what it refuses is an error in the console, which the window's checks let none of pass.
// A refusal is the browser's own report of it, and the addresses lead nowhere, so what is let through fails to load without one.

const DIST = path.resolve(__dirname, '../../../dist/renderer');

/** Load an empty page under the policy of the app's page `html`, as built. */
async function underPolicyOf(page: Page, html: string): Promise<void> {
  const policy = /<meta http-equiv="Content-Security-Policy"[^>]*>/.exec(readFileSync(path.join(DIST, html), 'utf8'))?.[0];
  if (policy === undefined) throw new Error(`${html} has no content security policy`);
  await page.route('https://claude-ui.test/', (route) => route.fulfill({ contentType: 'text/html', body: `<!doctype html><head>${policy}</head>` }));
  await page.goto('https://claude-ui.test/');
}

/** Whether the page's policy refuses each of these loads, by the directive that refuses it; null for one it lets through. */
const refusals = (page: Page): Promise<Record<string, string | null>> =>
  page.evaluate(async () => {
    const tried = async (url: string, load: (url: string) => unknown): Promise<string | null> => {
      let refused: string | null = null;
      // A report names the address refused, or its scheme alone, so one that comes late is not taken for the next load's.
      const heard = (event: SecurityPolicyViolationEvent): void => {
        if (url.startsWith(event.blockedURI)) refused = event.effectiveDirective;
      };
      document.addEventListener('securitypolicyviolation', heard);
      await Promise.resolve(load(url)).catch(() => undefined);
      // The report comes in a task of its own, after the load failed.
      await new Promise((resolve) => setTimeout(resolve, 50));
      document.removeEventListener('securitypolicyviolation', heard);
      return refused;
    };
    const image = (src: string): Promise<unknown> =>
      new Promise((resolve) => {
        const img = new Image();
        img.onload = img.onerror = resolve;
        img.src = src;
      });
    const style = (href: string): Promise<unknown> => new Promise((resolve) => document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href, onload: resolve, onerror: resolve })));
    const script = (url: string): Promise<unknown> => import(url);
    const own = 'claude-ui-plugin://acme/notepad/';
    return {
      ownScript: await tried(`${own}window.js`, script),
      ownStyle: await tried(`${own}window.css`, style),
      ownImage: await tried(`${own}logo.svg`, image),
      dataImage: await tried('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>', image),
      ownRequest: await tried(`${own}items.json`, (url) => fetch(url)),
      font: await tried(`${own}acme.woff2`, (url) => new FontFace('Acme', `url(${url})`).load()),
      webImage: await tried('https://acme.invalid/logo.svg', image),
      request: await tried('https://acme.invalid/items', (url) => fetch(url)),
      socket: await tried('wss://acme.invalid/', (url) => new WebSocket(url)),
      script: await tried('https://acme.invalid/lib.js', script),
      style: await tried('https://acme.invalid/look.css', style),
    };
  });

for (const [html, of] of [['index.html', 'the app’s window'], ['plugin-window.html', 'a plugin’s window of its own']] as const) {
  test(`in ${of} window code may show images of its plugin’s folder, and is refused requests and what the web holds`, async ({ page }) => {
    await underPolicyOf(page, html);
    expect(await refusals(page)).toEqual({ ownScript: null, ownStyle: null, ownImage: null, dataImage: null, ownRequest: 'connect-src', font: 'font-src', webImage: 'img-src', request: 'connect-src', socket: 'connect-src', script: 'script-src-elem', style: 'style-src-elem' });
  });
}
