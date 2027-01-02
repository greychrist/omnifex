// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { createPlatform, type NativeBridge } from '@/lib/platform';

const fakeBridge = () => {
  const invoke = vi.fn<NativeBridge['invoke']>().mockResolvedValue(undefined);
  const bridge: NativeBridge = { invoke, onEvent: () => () => {} };
  return { bridge, invoke };
};

describe('createPlatform(bridge).openExternal', () => {
  it('hands the bridge the bare url string', async () => {
    const { bridge, invoke } = fakeBridge();
    await createPlatform(bridge).openExternal('https://x');
    expect(invoke).toHaveBeenCalledWith('shell:openExternal', 'https://x');
    expect(typeof invoke.mock.calls[0][1]).toBe('string');
  });

  it('names the browser when one is chosen', async () => {
    const { bridge, invoke } = fakeBridge();
    await createPlatform(bridge).openExternal('https://x', { browser: 'com.google.Chrome' });
    expect(invoke).toHaveBeenCalledWith('shell:openExternal', { url: 'https://x', browser: 'com.google.Chrome' });
  });

  it('a web client ignores the browser and opens a tab', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    await createPlatform(null).openExternal('https://x', { browser: 'com.google.Chrome' });
    expect(open).toHaveBeenCalledWith('https://x', '_blank', 'noopener,noreferrer');
    open.mockRestore();
  });

  it('refuses a non-http(s) url without invoking the bridge', async () => {
    const { bridge, invoke } = fakeBridge();
    await expect(createPlatform(bridge).openExternal('file:///etc/passwd')).rejects.toThrow(/Unsafe protocol/);
    expect(invoke).not.toHaveBeenCalled();
  });
});

describe('createPlatform(bridge).openPath', () => {
  it('invokes open_path with the path and the directory to resolve it against', async () => {
    const { bridge, invoke } = fakeBridge();
    await createPlatform(bridge).openPath('reports/a.md', '/proj');
    expect(invoke).toHaveBeenCalledWith('open_path', { path: 'reports/a.md', cwd: '/proj' });
  });

  it('omits cwd when there is none', async () => {
    const { bridge, invoke } = fakeBridge();
    await createPlatform(bridge).openPath('/tmp/a.md');
    expect(invoke).toHaveBeenCalledWith('open_path', { path: '/tmp/a.md' });
  });

  it('is unsupported in the web client', async () => {
    await expect(createPlatform(null).openPath('/tmp/a.md')).rejects.toThrow(/not available in the web client/);
  });
});

describe('createPlatform().captureScreenshot', () => {
  it('asks the Mac app', async () => {
    const { bridge, invoke } = fakeBridge();
    await createPlatform(bridge).captureScreenshot('clipboard');
    expect(invoke).toHaveBeenLastCalledWith('screenshot:capture', { to: 'clipboard' });
    await createPlatform(bridge).captureScreenshot('file');
    expect(invoke).toHaveBeenLastCalledWith('screenshot:capture', { to: 'file' });
  });

  it('is unsupported in the web client', async () => {
    await expect(createPlatform(null).captureScreenshot('file')).rejects.toThrow(/not available in the web client/);
  });
});

describe('createPlatform().listBrowsers', () => {
  it('asks the Mac app', async () => {
    const { bridge, invoke } = fakeBridge();
    invoke.mockResolvedValue([{ bundleId: 'com.apple.Safari', name: 'Safari' }]);
    await expect(createPlatform(bridge).listBrowsers()).resolves.toEqual([{ bundleId: 'com.apple.Safari', name: 'Safari' }]);
    expect(invoke).toHaveBeenCalledWith('shell:listBrowsers');
  });

  it('is empty on a web client, which cannot choose', async () => {
    await expect(createPlatform(null).listBrowsers()).resolves.toEqual([]);
  });
});

describe('createPlatform().showNotification', () => {
  it('raises an OS notification through the Mac app', async () => {
    const { bridge, invoke } = fakeBridge();
    await expect(
      createPlatform(bridge).showNotification({ title: 'T', body: 'B', id: 'x:1' }),
    ).resolves.toBe(true);
    expect(invoke).toHaveBeenCalledWith('notify:show', { title: 'T', body: 'B', id: 'x:1', isError: false, tabId: null });
  });

  it('reports false on a web client, which has no notification centre to reach', async () => {
    await expect(createPlatform(null).showNotification({ title: 'T', body: 'B', id: 'x:1' })).resolves.toBe(false);
  });
});

describe('createPlatform().containsPageScripts', () => {
  it('is true only when the app says its native blocks are in place', () => {
    const bridge = (containsPages?: boolean) => ({ invoke: async () => null, onEvent: () => () => {}, ...(containsPages === undefined ? {} : { containsPages }) });
    expect(createPlatform(null).containsPageScripts).toBe(false);
    expect(createPlatform(bridge()).containsPageScripts).toBe(false);
    expect(createPlatform(bridge(false)).containsPageScripts).toBe(false);
    expect(createPlatform(bridge(true)).containsPageScripts).toBe(true);
  });
});

describe('createPlatform().openFileInBrowser', () => {
  it('hands the app an encoded file address and the browser, or the default one', async () => {
    const { bridge, invoke } = fakeBridge();
    await createPlatform(bridge).openFileInBrowser('/tmp/50% off #1.html', 'com.example.browser');
    await createPlatform(bridge).openFileInBrowser('/tmp/a.html', null);
    expect(invoke.mock.calls).toEqual([
      ['open_path', { path: 'file:///tmp/50%25%20off%20%231.html', browser: 'com.example.browser' }],
      ['open_path', { path: 'file:///tmp/a.html', browser: 'default' }],
    ]);
  });

  it('is not for a web client', async () => {
    await expect(createPlatform(null).openFileInBrowser('/tmp/a.html', null)).rejects.toThrow(/not available/);
  });
});
