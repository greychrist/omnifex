// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadGuard } from '@/lib/pages/loadGuard';
import type { PageContent } from '@/lib/pages/types';

const pagesGet = vi.fn<(id: string) => Promise<PageContent | null>>();
vi.mock('@/lib/api', () => ({ api: { pagesGet: (id: string) => pagesGet(id) } }));

const host = vi.hoisted(() => ({ contains: true, desktop: true, revealInFinder: vi.fn(async () => {}), openFileInBrowser: vi.fn(async () => {}) }));
vi.mock('@/lib/platform', () => ({
  platform: {
    get containsPageScripts() { return host.contains; },
    get isDesktop() { return host.desktop; },
    revealInFinder: host.revealInFinder,
    openFileInBrowser: host.openFileInBrowser,
  },
}));
vi.mock('@/lib/signInBrowser', () => ({ getSignInBrowser: async (dir: string) => (dir === '/cfg/home' ? 'com.example.browser' : null) }));

import { PageTab } from '../PageTab';

const content = (html: string | null, problem: PageContent['problem'] = null): PageContent => ({
  page: { id: 'p1', title: 'Lemonade sales', icon: null, account: null, shownAt: 1 }, html, problem, location: '~/reports/lemonade.html', path: '/Users/someone/reports/lemonade.html',
  session: { id: 'cli-1', projectPath: '/p/lemonade.stand' }, configDir: '/cfg/home',
});
const listeners = new Map<string, (p: unknown) => void>();
let stateListener: ((s: string) => void) | null = null;
const fire = async (channel: string, payload: unknown) => { await act(async () => { listeners.get(channel)?.(payload); await Promise.resolve(); }); };
const frame = () => screen.queryByTitle<HTMLIFrameElement>('Lemonade sales');
const onUpdated = vi.fn();
const onSeen = vi.fn();
const tab = (isActive: boolean) => <PageTab pageId="p1" title="Lemonade sales" isActive={isActive} onUpdated={onUpdated} onSeen={onSeen} />;
const desktop = (on: boolean) => { host.contains = on; };

beforeEach(() => {
  localStorage.clear();
  listeners.clear();
  desktop(true);
  host.desktop = true;
  host.revealInFinder.mockClear();
  host.openFileInBrowser.mockClear();
  pagesGet.mockReset().mockResolvedValue(content('<p>one</p>'));
  onUpdated.mockReset();
  onSeen.mockReset();
  (window as unknown as { electronAPI: unknown }).electronAPI = {
    onEvent: (ch: string, cb: (p: unknown) => void) => { listeners.set(ch, cb); return () => { listeners.delete(ch); }; },
  };
  window.__omnifexRemote = {
    mode: 'desktop', url: null,
    client: { state: 'connected', onStateChange: (cb: (s: string) => void) => { stateListener = cb; return () => { stateListener = null; }; } },
  } as never;
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('PageTab', () => {
  it('shows the page in a sandboxed frame that is never same-origin', async () => {
    render(tab(true));
    await waitFor(() => { expect(frame()).not.toBeNull(); });
    expect(frame()?.getAttribute('sandbox')).toBe('allow-scripts');
    expect(frame()?.getAttribute('src')).toBeNull();
    expect(frame()?.getAttribute('allow')).toBeNull();
    expect(frame()?.srcdoc).toContain('<p>one</p>');
    expect(frame()?.srcdoc).toContain("script-src 'unsafe-inline'");
    expect(onSeen).toHaveBeenCalled();
  });

  it('loads nothing until its tab is first shown', async () => {
    const { rerender } = render(tab(false));
    await fire('page-changed', { id: 'p1' });
    expect(pagesGet).not.toHaveBeenCalled();
    rerender(tab(true));
    await waitFor(() => { expect(frame()).not.toBeNull(); });
  });

  it('reloads the same frame when its file changes, and ignores other pages', async () => {
    render(tab(true));
    await waitFor(() => { expect(frame()).not.toBeNull(); });
    const before = frame();
    pagesGet.mockResolvedValue(content('<p>two</p>'));
    await fire('page-changed', { id: 'other' });
    expect(pagesGet).toHaveBeenCalledTimes(1);
    await fire('page-changed', { id: 'p1' });
    await waitFor(() => { expect(frame()?.srcdoc).toContain('<p>two</p>'); });
    expect(frame()).toBe(before);
  });

  it.each([['missing', /missing/i], ['empty', /empty/i]] as const)('keeps the last good page when the file is %s, and says so', async (problem, words) => {
    render(tab(true));
    await waitFor(() => { expect(frame()).not.toBeNull(); });
    pagesGet.mockResolvedValue(content(null, problem));
    await fire('page-changed', { id: 'p1' });
    await waitFor(() => { expect(screen.getByRole('status').textContent).toMatch(words); });
    expect(screen.getByRole('status').textContent).toMatch(/last good/i);
    expect(frame()?.srcdoc).toContain('<p>one</p>');
    pagesGet.mockResolvedValue(content('<p>back</p>'));
    await fire('page-changed', { id: 'p1' });
    await waitFor(() => { expect(screen.queryByRole('status')).toBeNull(); });
  });

  it('says only what is wrong when there is no last good page', async () => {
    pagesGet.mockResolvedValue(content(null, 'missing'));
    render(tab(true));
    await waitFor(() => { expect(screen.getByRole('status').textContent).toMatch(/missing/i); });
    expect(screen.getByRole('status').textContent).not.toMatch(/last good/i);
    expect(frame()).toBeNull();
  });

  it('says so when OmniFex no longer knows the page', async () => {
    pagesGet.mockResolvedValue(null);
    render(tab(true));
    await waitFor(() => { expect(screen.getByRole('status').textContent).toMatch(/ask claude to show it again/i); });
  });

  it('catches up after a reconnect, marking the tab only if it is hidden and the page differs', async () => {
    const { rerender } = render(tab(true));
    await waitFor(() => { expect(frame()).not.toBeNull(); });
    rerender(tab(false));
    await act(async () => { stateListener?.('connected'); await Promise.resolve(); });
    expect(onUpdated).not.toHaveBeenCalled();
    pagesGet.mockResolvedValue(content('<p>two</p>'));
    await act(async () => { stateListener?.('connected'); await Promise.resolve(); });
    await waitFor(() => { expect(onUpdated).toHaveBeenCalledTimes(1); });
  });

  it('turns page scripts off where the app cannot contain them, and says so', async () => {
    desktop(false);
    pagesGet.mockResolvedValue(content('<p>one</p><script>draw()</script>'));
    render(tab(true));
    await waitFor(() => { expect(screen.getByText(/scripts are off/i)).toBeTruthy(); });
    expect(frame()?.srcdoc).toMatch(/script-src 'nonce-/);
  });

  it('says nothing about scripts when the page has none', async () => {
    desktop(false);
    render(tab(true));
    await waitFor(() => { expect(frame()).not.toBeNull(); });
    expect(screen.queryByText(/scripts are off/i)).toBeNull();
  });

  it('waits for a click when the page never finished loading last time', async () => {
    loadGuard.begin('p1');
    render(tab(true));
    expect(frame()).toBeNull();
    expect(pagesGet).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /load it/i }));
    await waitFor(() => { expect(frame()).not.toBeNull(); });
  });

  it('trusts a page again once it has stayed responsive after loading', async () => {
    render(tab(true));
    await waitFor(() => { expect(frame()).not.toBeNull(); });
    vi.useFakeTimers();
    fireEvent.load(frame() as HTMLIFrameElement);
    expect(loadGuard.wasStuck('p1')).toBe(true);
    vi.advanceTimersByTime(5000);
    expect(loadGuard.wasStuck('p1')).toBe(false);
  });

  it.each(['closing its tab', 'leaving the window'])('does not hold %s early against a page', async (how) => {
    const view = render(tab(true));
    await waitFor(() => { expect(frame()).not.toBeNull(); });
    expect(loadGuard.wasStuck('p1')).toBe(true);
    if (how === 'closing its tab') view.unmount();
    else window.dispatchEvent(new Event('pagehide'));
    expect(loadGuard.wasStuck('p1')).toBe(false);
  });

  it('shows where the file is, as text to copy and nothing to type in', async () => {
    render(tab(true));
    await waitFor(() => { expect(screen.getByLabelText('File location').textContent).toBe('~/reports/lemonade.html'); });
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('names each button under its icon', async () => {
    render(tab(true));
    await screen.findByRole('button', { name: 'Go to session' });
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Refresh', '', 'Session', 'Finder', 'Browser']);
  });

  it('copies the full path', async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(tab(true));
    fireEvent.click(await screen.findByRole('button', { name: 'Copy path' }));
    await waitFor(() => { expect(writeText).toHaveBeenCalledWith('/Users/someone/reports/lemonade.html'); });
  });

  it('goes to the session that showed the page', async () => {
    const opened = vi.fn();
    window.addEventListener('open-session-in-tab', opened);
    render(tab(true));
    fireEvent.click(await screen.findByRole('button', { name: 'Go to session' }));
    window.removeEventListener('open-session-in-tab', opened);
    expect((opened.mock.calls[0][0] as CustomEvent).detail).toEqual({
      session: { id: 'cli-1', project_id: '-p-lemonade-stand', project_path: '/p/lemonade.stand', created_at: expect.any(Number) as number },
    });
  });

  it('shows the file in Finder, and opens it in the account\'s browser', async () => {
    render(tab(true));
    fireEvent.click(await screen.findByRole('button', { name: 'Show in Finder' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open in browser' }));
    expect(host.revealInFinder).toHaveBeenCalledWith('/Users/someone/reports/lemonade.html');
    await waitFor(() => { expect(host.openFileInBrowser).toHaveBeenCalledWith('/Users/someone/reports/lemonade.html', 'com.example.browser'); });
  });

  it('offers only what can work: no Mac buttons elsewhere, none for a missing file, no session it never had', async () => {
    host.desktop = false;
    render(tab(true));
    await screen.findByRole('button', { name: 'Go to session' });
    expect(screen.queryByRole('button', { name: 'Show in Finder' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Open in browser' })).toBeNull();
    cleanup();
    host.desktop = true;
    pagesGet.mockResolvedValue({ ...content(null, 'missing'), session: null });
    render(tab(true));
    const finder = await screen.findByRole<HTMLButtonElement>('button', { name: 'Show in Finder' });
    expect(finder.disabled).toBe(true);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Open in browser' }).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Go to session' })).toBeNull();
  });

  it('refreshes on demand: reads the file again and runs the page again even when it has not changed', async () => {
    render(tab(true));
    await waitFor(() => { expect(frame()).not.toBeNull(); });
    const same = frame() as HTMLIFrameElement;
    const reruns = vi.spyOn(same, 'srcdoc', 'set');
    fireEvent.click(screen.getByRole('button', { name: 'Refresh page' }));
    await waitFor(() => { expect(reruns).toHaveBeenCalledTimes(1); });
    expect(pagesGet).toHaveBeenCalledTimes(2);
    expect(loadGuard.wasStuck('p1')).toBe(true);
    expect(frame()).toBe(same);
    expect(onUpdated).not.toHaveBeenCalled();
  });

  it('does not run the last good page again when a refresh finds the file missing', async () => {
    render(tab(true));
    await waitFor(() => { expect(frame()).not.toBeNull(); });
    const reruns = vi.spyOn(frame() as HTMLIFrameElement, 'srcdoc', 'set');
    pagesGet.mockResolvedValue(content(null, 'missing'));
    fireEvent.click(screen.getByRole('button', { name: 'Refresh page' }));
    await waitFor(() => { expect(screen.getByRole('status').textContent).toMatch(/missing/i); });
    expect(reruns).not.toHaveBeenCalled();
    expect(screen.getByLabelText('File location').textContent).toBe('~/reports/lemonade.html');
  });

  it('never listens to the page', async () => {
    const add = vi.spyOn(window, 'addEventListener');
    render(tab(true));
    await waitFor(() => { expect(frame()).not.toBeNull(); });
    expect(add.mock.calls.map(([type]) => type)).not.toContain('message');
    add.mockRestore();
  });
});
