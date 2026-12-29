import { beforeEach, describe, expect, it, vi } from 'vitest';

const { setProxy, resolveProxy, setWebRTCIPHandlingPolicy } = vi.hoisted(() => ({
  setProxy: vi.fn<(config: { mode: string; pacScript: string }) => Promise<void>>(),
  resolveProxy: vi.fn<(url: string) => Promise<string>>(),
  setWebRTCIPHandlingPolicy: vi.fn(),
}));
vi.mock('electron', () => ({ session: { defaultSession: { setProxy }, fromPartition: () => ({ resolveProxy }) } }));
vi.mock('../../../../src/main/logs/log', () => ({ log: vi.fn(), errorText: String }));

/** Where a request to `host` goes by the rules last put in force. */
function wayTo(host: string): string {
  const script = Buffer.from(setProxy.mock.lastCall![0].pacScript.replace(/^.*;base64,/, ''), 'base64').toString();
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- the rules are a script the browser runs, so this runs it as the browser would
  return new Function(`${script}; return FindProxyForURL('https://${host}/', '${host}');`)() as string;
}
const NOWHERE = 'PROXY 127.0.0.1:9';

/** The module afresh, since the hosts let past are kept for the run. */
const network = async () => {
  vi.resetModules();
  return import('../../../../src/main/window/network');
};

beforeEach(() => {
  vi.clearAllMocks();
  setProxy.mockResolvedValue(undefined);
  resolveProxy.mockResolvedValue('DIRECT');
});

describe("the windows' network", () => {
  it('leads nowhere but to the spelling dictionaries as the app starts', async () => {
    const { closeNetwork } = await network();
    await closeNetwork();
    expect(wayTo('acme.test')).toBe(NOWHERE);
    expect(wayTo('172.20.0.1')).toBe(NOWHERE);
    expect(wayTo('redirector.gvt1.com')).toBe('DIRECT');
    expect(wayTo('r4---sn-acme.gvt1.com')).toBe('DIRECT');
    expect(wayTo('gvt1.com.acme.test')).toBe(NOWHERE);
  });

  it('lets a page past to the hosts its kind declares, by the way the system goes there, and keeps those of an earlier page', async () => {
    const { closeNetwork, letPast } = await network();
    await closeNetwork();
    resolveProxy.mockImplementation((url) => Promise.resolve(url.includes('scripts') ? 'PROXY proxy.acme.test:8080' : 'DIRECT'));
    await letPast({ scripts: ['https://scripts.acme.test/lib/'], styles: [], fonts: [] });
    expect(wayTo('scripts.acme.test')).toBe('PROXY proxy.acme.test:8080');
    expect(wayTo('fonts.acme.test')).toBe(NOWHERE);
    await letPast({ scripts: [], styles: [], fonts: ['https://fonts.acme.test'] });
    expect(wayTo('fonts.acme.test')).toBe('DIRECT');
    expect(wayTo('scripts.acme.test')).toBe('PROXY proxy.acme.test:8080');
    expect(wayTo('acme.test')).toBe(NOWHERE);
  });

  it('follows the system’s way to a host when a page is opened again', async () => {
    const { letPast } = await network();
    const page = { scripts: ['https://scripts.acme.test'], styles: [], fonts: [] };
    await letPast(page);
    expect(wayTo('scripts.acme.test')).toBe('DIRECT');
    resolveProxy.mockResolvedValue('PROXY proxy.acme.test:8080');
    await letPast(page);
    expect(wayTo('scripts.acme.test')).toBe('PROXY proxy.acme.test:8080');
  });

  it('keeps WebRTC to what goes by those rules', async () => {
    const { keepWebRtcIn } = await network();
    keepWebRtcIn({ setWebRTCIPHandlingPolicy } as unknown as Parameters<typeof keepWebRtcIn>[0]);
    expect(setWebRTCIPHandlingPolicy).toHaveBeenCalledWith('disable_non_proxied_udp');
  });
});
