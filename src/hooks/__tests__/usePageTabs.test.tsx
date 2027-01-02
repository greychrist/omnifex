// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PageInfo } from '@/lib/pages/types';

const pagesList = vi.fn<() => Promise<PageInfo[]>>();
vi.mock('@/lib/api', () => ({
  api: {
    listAccounts: vi.fn(async () => [{ id: 1 }]),
    releaseSession: vi.fn(async () => undefined),
    pagesList: () => pagesList(),
  },
}));

import { TabProvider, useTabContext } from '@/contexts/TabContext';
import { usePageTabs } from '../usePageTabs';

const page = (id: string, shownAt: number, over: Partial<PageInfo> = {}): PageInfo => ({
  id, title: `Page ${id}`, icon: 'map', account: { name: 'Home', color: 'blue', icon: 'home' }, shownAt, ...over,
});
const listeners = new Map<string, (p: unknown) => void>();
let stateListener: ((s: string) => void) | null = null;
const onLimit = vi.fn();
const mount = async () => {
  const view = renderHook(() => { const ctx = useTabContext(); usePageTabs(onLimit); return ctx; }, { wrapper: TabProvider });
  await waitFor(() => { expect(view.result.current.tabs.length).toBeGreaterThan(0); });
  await act(async () => { await Promise.resolve(); });
  const pages = () => view.result.current.tabs.filter((t) => t.type === 'page');
  return { ...view, pages };
};
const fire = (channel: string, payload: unknown) => { act(() => { listeners.get(channel)?.(payload); }); };

beforeEach(() => {
  localStorage.clear();
  listeners.clear();
  onLimit.mockReset();
  pagesList.mockReset().mockResolvedValue([]);
  (window as unknown as { electronAPI: unknown }).electronAPI = {
    onEvent: (ch: string, cb: (p: unknown) => void) => { listeners.set(ch, cb); return () => { listeners.delete(ch); }; },
  };
  window.__omnifexRemote = {
    mode: 'desktop', url: null,
    client: { state: 'connected', onStateChange: (cb: (s: string) => void) => { stateListener = cb; return () => { stateListener = null; }; } },
  } as never;
});
afterEach(() => { cleanup(); });

describe('usePageTabs', () => {
  it('opens a shown page at the front, with its account', async () => {
    const { result, pages } = await mount();
    fire('page-shown', { page: page('a', 1), focus: true });
    expect(pages()).toEqual([expect.objectContaining({ pageId: 'a', title: 'Page a', icon: 'map', accountName: 'Home', accountColor: 'blue', accountIcon: 'home' })]);
    expect(result.current.activeTabId).toBe(pages()[0].id);
    expect(pages()[0].hasUpdate).toBeFalsy();
  });

  it('opens in the background with a dot when another device is in front', async () => {
    const { result, pages } = await mount();
    const before = result.current.activeTabId;
    fire('page-shown', { page: page('a', 1), focus: false });
    expect(result.current.activeTabId).toBe(before);
    expect(pages()[0].hasUpdate).toBe(true);
  });

  it('reuses the tab of a page already open and never takes focus for it', async () => {
    const { result, pages } = await mount();
    const before = result.current.activeTabId as string;
    fire('page-shown', { page: page('a', 1), focus: true });
    act(() => { result.current.setActiveTab(before); });
    fire('page-shown', { page: page('a', 2, { title: 'New title', account: { name: 'Office' } }), focus: true });
    expect(pages()).toEqual([expect.objectContaining({ title: 'New title', hasUpdate: true, accountName: 'Home' })]);
    expect(result.current.activeTabId).toBe(before);
  });

  it('makes one tab when two calls for a file arrive together', async () => {
    const { pages } = await mount();
    act(() => {
      listeners.get('page-shown')?.({ page: page('a', 1), focus: true });
      listeners.get('page-shown')?.({ page: page('a', 2), focus: true });
    });
    expect(pages()).toHaveLength(1);
  });

  it('puts a dot on a hidden tab when its file changes, and none on the tab in front', async () => {
    const { result, pages } = await mount();
    const first = result.current.activeTabId as string;
    fire('page-shown', { page: page('a', 1), focus: true });
    fire('page-changed', { id: 'a' });
    expect(pages()[0].hasUpdate).toBeFalsy();
    act(() => { result.current.setActiveTab(first); });
    fire('page-changed', { id: 'a' });
    expect(pages()[0].hasUpdate).toBe(true);
  });

  it('adds what it missed while disconnected, in the background, but not a page closed here', async () => {
    const { result, pages } = await mount();
    fire('page-shown', { page: page('a', 1), focus: true });
    act(() => { result.current.removeTab(pages()[0].id); });
    const before = result.current.activeTabId;
    pagesList.mockResolvedValue([page('a', 1), page('b', 2)]);
    await act(async () => { stateListener?.('connected'); await Promise.resolve(); });
    await waitFor(() => { expect(pages().map((t) => t.pageId)).toEqual(['b']); });
    expect(result.current.activeTabId).toBe(before);
  });

  it('does not open old pages on a device that is new', async () => {
    pagesList.mockResolvedValue([page('a', 5)]);
    const { pages } = await mount();
    expect(pages()).toEqual([]);
    pagesList.mockResolvedValue([page('a', 5), page('b', 6)]);
    await act(async () => { stateListener?.('connected'); await Promise.resolve(); });
    await waitFor(() => { expect(pages().map((t) => t.pageId)).toEqual(['b']); });
  });

  it('says so when there is no room for another tab', async () => {
    const { pages } = await mount();
    for (let i = 0; i < 19; i++) fire('page-shown', { page: page(`p${String(i)}`, i + 1), focus: false });
    expect(onLimit).not.toHaveBeenCalled();
    fire('page-shown', { page: page('last', 99), focus: true });
    expect(pages()).toHaveLength(19);
    expect(onLimit).toHaveBeenCalledWith('Page last');
  });
});
