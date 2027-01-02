import { useEffect, useLayoutEffect, useRef } from 'react';
import { useTabContext } from '@/contexts/TabContext';
import { api } from '@/lib/api';
import { logAndForget } from '@/lib/fireAndLog';
import type { PageInfo, PageShown } from '@/lib/pages/types';

/** The newest `shownAt` this device has handled. Tabs are per device, so each keeps its own. */
const SHOWN_THROUGH_KEY = 'omnifex.pages.shownThrough';

function shownThrough(): number | null {
  const raw = localStorage.getItem(SHOWN_THROUGH_KEY);
  return raw === null ? null : Number(raw) || 0;
}

function handled(shownAt: number): void {
  localStorage.setItem(SHOWN_THROUGH_KEY, String(Math.max(shownAt, shownThrough() ?? 0)));
}

export function usePageTabs(onNoRoom: (title: string) => void): void {
  const { tabs, activeTabId, addTab, updateTab } = useTabContext();
  const ready = tabs.length > 0;
  const latest = useRef({ tabs, activeTabId, addTab, updateTab, onNoRoom });
  useLayoutEffect(() => { latest.current = { tabs, activeTabId, addTab, updateTab, onNoRoom }; });
  // Tabs added since the last render, which `tabs` does not show yet.
  const added = useRef(new Map<string, string>());
  useEffect(() => { added.current.clear(); }, [tabs]);

  useEffect(() => {
    if (!ready) return;

    const tabOf = (pageId: string): string | undefined =>
      latest.current.tabs.find((t) => t.pageId === pageId)?.id ?? added.current.get(pageId);

    const show = (page: PageInfo, focus: boolean): void => {
      handled(page.shownAt);
      const existing = tabOf(page.id);
      if (existing) {
        latest.current.updateTab(existing, {
          title: page.title,
          icon: page.icon ?? undefined,
          ...(existing === latest.current.activeTabId ? {} : { hasUpdate: true }),
        });
        return;
      }
      try {
        added.current.set(page.id, latest.current.addTab({
          type: 'page',
          pageId: page.id,
          title: page.title,
          icon: page.icon ?? undefined,
          accountName: page.account?.name,
          accountColor: page.account?.color,
          accountIcon: page.account?.icon,
          agent: 'claude',
          status: 'idle',
          hasUnsavedChanges: false,
          ...(focus ? {} : { hasUpdate: true }),
        }, { background: !focus }));
      } catch {
        latest.current.onNoRoom(page.title);
      }
    };

    const catchUp = async (): Promise<void> => {
      const pages = await api.pagesList();
      const since = shownThrough();
      const newest = Math.max(0, ...pages.map((p) => p.shownAt));
      if (since !== null) {
        for (const page of pages.filter((p) => p.shownAt > since).sort((a, b) => a.shownAt - b.shownAt)) show(page, false);
      }
      handled(newest);
    };

    const offShown = window.electronAPI.onEvent('page-shown', (payload: unknown) => {
      const { page, focus } = payload as PageShown;
      show(page, focus);
    });
    const offChanged = window.electronAPI.onEvent('page-changed', (payload: unknown) => {
      const id = tabOf((payload as { id: string }).id);
      if (id && id !== latest.current.activeTabId) latest.current.updateTab(id, { hasUpdate: true });
    });
    logAndForget('page-tabs:catch-up', catchUp());
    const offState = window.__omnifexRemote?.client?.onStateChange((state) => {
      if (state === 'connected') logAndForget('page-tabs:catch-up', catchUp());
    });
    return () => {
      offShown();
      offChanged();
      offState?.();
    };
  }, [ready]);
}
