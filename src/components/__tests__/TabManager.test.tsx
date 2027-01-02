// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { FileText, Folder, GitPullRequest, List, MessageSquare, DollarSign } from 'lucide-react';
import { getTabIcon, TabManager, TAB_REVEAL_MARGIN_PX } from '../TabManager';
import type { Tab } from '@/contexts/TabContext';
import type { JsonlNode } from '@/types/jsonl';
import { useClaudeSessionStore } from '@/stores/claudeSessionStore';

// Reorder relies on layout effects jsdom cannot measure, so motion.* and
// Reorder.* render as plain DOM.
vi.mock('framer-motion', () => ({
  motion: new Proxy(
    {},
    {
      get: (_, key) => {
        const Tag = key as string;
        return ({ children, ...rest }: any) => {
          const { initial: _initial, animate: _animate, exit: _exit, transition: _transition, layout: _layout, whileTap: _whileTap, whileDrag: _whileDrag, layoutScroll: _layoutScroll, ...domProps } = rest;
          // eslint-disable-next-line @typescript-eslint/no-require-imports -- vi.mock factory hoisted before module imports settle.
          return require('react').createElement(Tag, domProps, children);
        };
      },
    },
  ),
  AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Reorder: {
    Group: ({ children, onReorder: _onReorder, values: _values, axis: _axis, layoutScroll: _layoutScroll, ...rest }: any) => {
      return <div {...rest}>{children}</div>;
    },
    Item: ({ children, value: _value, id, dragListener: _dragListener, whileDrag: _whileDrag, onDragStart: _onDragStart, onDragEnd: _onDragEnd, ...rest }: any) => {
      return <div data-tab-id={id} {...rest}>{children}</div>;
    },
  },
}));

vi.mock('@/contexts/AccountsContext', () => ({
  useAccounts: () => ({
    accounts: [],
    refresh: async () => {},
    getColor: () => null,
    getIcon: () => null,
    getAccountType: () => null,
  }),
}));
vi.mock('@/hooks', () => ({
  useTheme: () => ({ theme: 'gray', setTheme: async () => {} }),
}));

// Hoisted for the mock factory; reset in afterEach.
const density = vi.hoisted((): { current: 'expanded' | 'compact' } => ({
  current: 'expanded',
}));
const maxWidth = vi.hoisted((): { current: number | null } => ({ current: null }));
vi.mock('@/contexts/MessageRenderingContext', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/contexts/MessageRenderingContext')>();
  const { createDefaultConfig } = await import('@/lib/messageRenderingConfig');
  return {
    ...actual,
    useMessageRenderingConfig: () => {
      const config = createDefaultConfig();
      config.tabs.density = density.current;
      if (maxWidth.current !== null) config.tabs.maxWidth = maxWidth.current;
      return { config, setConfig: () => { /* noop */ }, loaded: true };
    },
  };
});

const useTabStateMock = vi.fn();
const useTabContextMock = vi.fn();
vi.mock('@/hooks/useTabState', () => ({
  useTabState: () => useTabStateMock(),
}));
vi.mock('@/contexts/TabContext', () => ({
  useTabContext: () => useTabContextMock(),
}));

afterEach(() => {
  cleanup();
  useTabStateMock.mockReset();
  useTabContextMock.mockReset();
  density.current = 'expanded';
  maxWidth.current = null;
});

function makeTab(partial: Partial<Tab> & Pick<Tab, 'id' | 'type' | 'title'>): Tab {
  return {
    agent: 'claude',
    status: 'idle',
    hasUnsavedChanges: false,
    order: 0,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    ...partial,
  };
}

interface StateOverrides {
  tabs?: Tab[];
  activeTabId?: string | null;
  canAddTab?: boolean;
  createProjectsTab?: () => string | null;
  closeTab?: (id: string) => Promise<boolean>;
  switchToTab?: (id: string) => void;
}

function installState(overrides: StateOverrides = {}) {
  const tabs = overrides.tabs ?? [];
  const createProjectsTab = overrides.createProjectsTab ?? vi.fn(() => 'new-tab-id');
  const closeTab = overrides.closeTab ?? vi.fn(async () => true);
  const switchToTab = overrides.switchToTab ?? vi.fn();
  const canAddTab = vi.fn(() => overrides.canAddTab ?? true);
  const reorderTabs = vi.fn();

  useTabStateMock.mockReturnValue({
    tabs,
    activeTabId: overrides.activeTabId ?? (tabs[0]?.id ?? null),
    createChatTab: vi.fn(),
    createProjectsTab,
    createMCPTab: vi.fn(),
    createLimaTab: vi.fn(),
    createSettingsTab: vi.fn(),
    createClaudeMdTab: vi.fn(),
    createClaudeFileTab: vi.fn(),
    closeTab,
    closeCurrentTab: vi.fn(),
    switchToTab,
    switchToNextTab: vi.fn(),
    switchToPreviousTab: vi.fn(),
    switchToTabByIndex: vi.fn(),
    updateTab: vi.fn(),
    updateTabTitle: vi.fn(),
    updateTabStatus: vi.fn(),
    markTabAsChanged: vi.fn(),
    findTabBySessionId: vi.fn(),
    findTabByType: vi.fn(),
    canAddTab,
    activeTab: tabs.find((t) => t.id === overrides.activeTabId),
    tabCount: tabs.length,
    chatTabCount: tabs.filter((t) => t.type === 'chat').length,
  });

  useTabContextMock.mockReturnValue({
    reorderTabs,
  });

  return { createProjectsTab, closeTab, switchToTab, canAddTab, reorderTabs };
}

describe('tab hover shows the session name', () => {
  const titleNode = (customTitle: string) =>
    ({ kind: 'custom-title', raw: { type: 'custom-title', customTitle }, sessionId: 's' }) as unknown as JsonlNode;

  const hoverTextFor = (id: string, container: HTMLElement): string | null =>
    container.querySelector(`[data-tab-id="${id}"]`)?.getAttribute('title') ?? null;

  afterEach(() => { useClaudeSessionStore.getState().__resetForTests(); });

  it('reads the name out of that tab’s own transcript', () => {
    useClaudeSessionStore.getState().setMessages('t1', [titleNode('Rate-limit spike')]);
    installState({ tabs: [makeTab({ id: 't1', type: 'chat', title: 'omnifex' })] });
    const { container } = render(<TabManager />);
    expect(hoverTextFor('t1', container)).toBe('Rate-limit spike');
  });

  it('gives each tab its own name', () => {
    useClaudeSessionStore.getState().setMessages('t1', [titleNode('Rate-limit spike')]);
    useClaudeSessionStore.getState().setMessages('t2', [titleNode('Cache TTL work')]);
    installState({
      tabs: [
        makeTab({ id: 't1', type: 'chat', title: 'omnifex' }),
        makeTab({ id: 't2', type: 'chat', title: 'omnifex' }),
      ],
    });
    const { container } = render(<TabManager />);
    expect(hoverTextFor('t1', container)).toBe('Rate-limit spike');
    expect(hoverTextFor('t2', container)).toBe('Cache TTL work');
  });

  it('prints the name under the project name', () => {
    useClaudeSessionStore.getState().setMessages('t1', [titleNode('Rate-limit spike')]);
    installState({ tabs: [makeTab({ id: 't1', type: 'chat', title: 'omnifex' })] });
    render(<TabManager />);
    expect(screen.getByTestId('tab-session-name').textContent).toBe('Rate-limit spike');
  });

  it('leaves the second line off a session with no name', () => {
    installState({ tabs: [makeTab({ id: 't1', type: 'chat', title: 'omnifex' })] });
    render(<TabManager />);
    expect(screen.queryByTestId('tab-session-name')).toBeNull();
  });

  it('stays silent for a session with no name yet', () => {
    installState({ tabs: [makeTab({ id: 't1', type: 'chat', title: 'omnifex' })] });
    const { container } = render(<TabManager />);
    expect(hoverTextFor('t1', container)).toBeNull();
  });
});

describe('a page tab', () => {
  const pageTab = (over: Partial<Tab>) => makeTab({ id: 'p', type: 'page', title: 'Lemonade sales', pageId: 'x', ...over });
  const show = (over: Partial<Tab>, activeTabId: string) => {
    installState({ tabs: [makeTab({ id: 't1', type: 'chat', title: 'demo' }), pageTab(over)], activeTabId });
    render(<TabManager />);
  };

  it('uses the icon asked for, and a file for a name it does not have', () => {
    expect(getTabIcon({ type: 'page', icon: 'folder' })).toBe(Folder);
    expect(getTabIcon({ type: 'page', icon: 'no-such-icon' })).toBe(FileText);
    expect(getTabIcon({ type: 'page', icon: 'constructor' })).toBe(FileText);
    expect(getTabIcon({ type: 'page' })).toBe(FileText);
  });

  it('carries its account badge', () => {
    show({ accountName: 'Home' }, 't1');
    expect(screen.getByTitle('Home')).toBeTruthy();
  });

  it('shows a dot for an update only while it is behind another tab', () => {
    show({ hasUpdate: true }, 't1');
    expect(screen.getByRole('img', { name: 'Updated' })).toBeTruthy();
    cleanup();
    show({ hasUpdate: true }, 'p');
    expect(screen.queryByRole('img', { name: 'Updated' })).toBeNull();
  });
});

describe('getTabIcon', () => {
  it('returns the type default when no per-tab icon override is set', () => {
    expect(getTabIcon({ type: 'projects' })).toBe(Folder);
    expect(getTabIcon({ type: 'chat' })).toBe(MessageSquare);
  });

  it('gives the diff tab its own icon', () => {
    expect(getTabIcon({ type: 'diff' })).toBe(GitPullRequest);
  });

  it('gives the cost-report tab its own icon', () => {
    expect(getTabIcon({ type: 'cost-report' })).toBe(DollarSign);
  });

  it('honors a "list" icon override on a projects-type tab (sessions drill-down)', () => {
    expect(getTabIcon({ type: 'projects', icon: 'list' })).toBe(List);
  });

  it('falls through to the type default when icon override id is unknown (stale-state safe)', () => {
    expect(getTabIcon({ type: 'projects', icon: 'totally-not-a-real-icon-id' })).toBe(Folder);
    expect(getTabIcon({ type: 'chat', icon: 'whatever' })).toBe(MessageSquare);
  });

  it('treats undefined icon and missing icon identically', () => {
    expect(getTabIcon({ type: 'projects', icon: undefined })).toBe(Folder);
    expect(getTabIcon({ type: 'projects' })).toBe(Folder);
  });
});

describe('TabManager — rendering', () => {
  it('renders one TabItem per tab with its title', () => {
    installState({
      tabs: [
        makeTab({ id: 'a', type: 'chat', title: 'Chat A' }),
        makeTab({ id: 'b', type: 'projects', title: 'Projects' }),
      ],
      activeTabId: 'a',
    });

    render(<TabManager />);
    expect(screen.getByText('Chat A')).toBeDefined();
    expect(screen.getByText('Projects')).toBeDefined();
  });

  it('renders an account badge only when the tab has an accountName', () => {
    installState({
      tabs: [
        makeTab({ id: 'a', type: 'chat', title: 'With Acct', accountName: 'work' }),
        makeTab({ id: 'b', type: 'chat', title: 'No Acct' }),
      ],
      activeTabId: 'a',
    });

    const { container } = render(<TabManager />);
    expect(container.querySelectorAll('span[title="work"]').length).toBe(1);
  });

  it('shows the unsaved-changes dot only when no other status icon is present', () => {
    installState({
      tabs: [
        makeTab({ id: 'unsaved', type: 'chat', title: 'Dirty', hasUnsavedChanges: true }),
        makeTab({ id: 'running', type: 'chat', title: 'Spinning', hasUnsavedChanges: true, status: 'running' }),
      ],
      activeTabId: 'unsaved',
    });

    const { container } = render(<TabManager />);
    const dots = container.querySelectorAll('span[title="Unsaved changes"]');
    expect(dots.length).toBe(1);
  });

  it('renders a green checkmark for a completed (unread-result) tab', () => {
    installState({
      tabs: [
        makeTab({ id: 'a', type: 'chat', title: 'Done', hasUnreadResult: true, status: 'idle' }),
      ],
      activeTabId: null,
    });

    const { container } = render(<TabManager />);
    const check = container.querySelector('[aria-label="Completed"]');
    expect(check).not.toBeNull();
    expect(check?.classList.contains('animate-pulse')).toBe(true);
  });

  it('renders a yellow shield when a permission request is pending', () => {
    installState({
      tabs: [
        makeTab({ id: 'a', type: 'chat', title: 'Perm', waitingFor: 'permission' }),
      ],
      activeTabId: 'a',
    });

    const { container } = render(<TabManager />);
    const shield = container.querySelector('[aria-label="Permission request"]');
    expect(shield).not.toBeNull();
    expect(shield?.classList.contains('animate-pulse')).toBe(true);
  });

  it('renders a yellow question mark when a question is waiting', () => {
    installState({
      tabs: [
        makeTab({ id: 'a', type: 'chat', title: 'Q', waitingFor: 'question' }),
      ],
      activeTabId: 'a',
    });

    const { container } = render(<TabManager />);
    expect(container.querySelector('[aria-label="Question waiting"]')).not.toBeNull();
  });

  it('prioritizes the permission shield over the working spinner', () => {
    installState({
      tabs: [
        makeTab({
          id: 'a',
          type: 'chat',
          title: 'Blocked',
          status: 'running',
          promptStatus: 'working',
          waitingFor: 'permission',
        }),
      ],
      activeTabId: 'a',
    });

    const { container } = render(<TabManager />);
    expect(container.querySelector('[aria-label="Permission request"]')).not.toBeNull();
    expect(container.querySelector('.animate-spin')).toBeNull();
  });
});

describe('TabManager — interactions', () => {
  it('clicking a tab calls switchToTab with that tab id', () => {
    const { switchToTab } = installState({
      tabs: [
        makeTab({ id: 'a', type: 'chat', title: 'A' }),
        makeTab({ id: 'b', type: 'chat', title: 'B' }),
      ],
      activeTabId: 'a',
    });

    render(<TabManager />);
    fireEvent.click(screen.getByText('B'));
    expect(switchToTab).toHaveBeenCalledWith('b');
  });

  it('clicking the X button on a tab closes that tab (and stops propagation)', async () => {
    const { closeTab, switchToTab } = installState({
      tabs: [makeTab({ id: 'a', type: 'chat', title: 'A' })],
      activeTabId: 'a',
    });

    const { container } = render(<TabManager />);
    const closeBtn = container.querySelector('button[title="Close A"]');
    expect(closeBtn).not.toBeNull();
    await act(async () => { fireEvent.click(closeBtn!); });
    expect(closeTab).toHaveBeenCalledWith('a');
    expect(switchToTab).not.toHaveBeenCalled();
  });

  it('clicking the + button calls createProjectsTab when canAddTab is true', () => {
    const { createProjectsTab } = installState({
      tabs: [],
      canAddTab: true,
    });

    const { container } = render(<TabManager />);
    const newBtn = container.querySelector('button[title^="New project"]');
    expect(newBtn).not.toBeNull();
    fireEvent.click(newBtn!);
    expect(createProjectsTab).toHaveBeenCalledTimes(1);
  });

  it('does NOT call createProjectsTab when canAddTab is false (limit reached)', () => {
    const { createProjectsTab } = installState({
      tabs: [],
      canAddTab: false,
    });

    const { container } = render(<TabManager />);
    const newBtn = container.querySelector('button[title="Maximum tabs reached"]');
    expect(newBtn).not.toBeNull();
    fireEvent.click(newBtn!);
    expect(createProjectsTab).not.toHaveBeenCalled();
  });
});

describe('TabManager — revealing a clipped tab', () => {
  const rect = (left: number, right: number) =>
    ({ left, right, width: right - left, top: 0, bottom: 30, height: 30, x: left, y: 0, toJSON: () => ({}) }) as DOMRect;

  const place = (el: HTMLElement, left: number, right: number) => {
    Object.defineProperty(el, 'offsetLeft', { configurable: true, value: left });
    Object.defineProperty(el, 'offsetWidth', { configurable: true, value: right - left });
  };

  /** Tab edges are relative to the strip's visible left edge. */
  function layout(container: HTMLElement, tabRects: Record<string, [number, number]>) {
    const strip = container.querySelector<HTMLElement>('[data-testid="tab-strip-scroll"]')!;
    Object.defineProperty(strip, 'clientWidth', { configurable: true, value: 500 });
    strip.scrollLeft = 100;
    const scrollTo = vi.fn();
    strip.scrollTo = scrollTo;
    for (const [id, [l, r]] of Object.entries(tabRects)) {
      place(container.querySelector<HTMLElement>(`[data-tab-id="${id}"]`)!, 100 + l, 100 + r);
    }
    return scrollTo;
  }

  const tabs = [
    makeTab({ id: 'a', type: 'chat', title: 'A' }),
    makeTab({ id: 'b', type: 'chat', title: 'B' }),
    makeTab({ id: 'c', type: 'chat', title: 'C' }),
  ];

  it('scrolls right far enough to show a tab cut off on the right', () => {
    installState({ tabs, activeTabId: 'b' });
    const { container } = render(<TabManager />);
    const scrollTo = layout(container, { c: [450, 600] });
    fireEvent.click(screen.getByText('C'));
    expect(scrollTo).toHaveBeenCalledWith({ left: 100 + 100 + TAB_REVEAL_MARGIN_PX, behavior: 'smooth' });
  });

  it('scrolls left far enough to show a tab cut off on the left', () => {
    installState({ tabs, activeTabId: 'b' });
    const { container } = render(<TabManager />);
    const scrollTo = layout(container, { a: [-50, 100] });
    fireEvent.click(screen.getByText('A'));
    expect(scrollTo).toHaveBeenCalledWith({ left: 100 - 50 - TAB_REVEAL_MARGIN_PX, behavior: 'smooth' });
  });

  // framer-motion slides the tabs when the arrow slots mount, so a mid-slide rect is off by a slot's width.
  it('measures where the tab will be, not where its slide has got to', () => {
    installState({ tabs, activeTabId: 'b' });
    const { container } = render(<TabManager />);
    const scrollTo = layout(container, { c: [450, 600] });
    container.querySelector<HTMLElement>('[data-tab-id="c"]')!.getBoundingClientRect = () => rect(418, 568);
    fireEvent.click(screen.getByText('C'));
    expect(scrollTo).toHaveBeenCalledWith({ left: 100 + 100 + TAB_REVEAL_MARGIN_PX, behavior: 'smooth' });
    // `offsetLeft` counts from the nearest positioned ancestor.
    expect(container.querySelector('[data-testid="tab-strip-scroll"]')!.className.split(' ')).toContain('relative');
  });

  it('reveals the already-active tab when it is clicked while clipped', () => {
    installState({ tabs, activeTabId: 'c' });
    const { container } = render(<TabManager />);
    const scrollTo = layout(container, { c: [450, 600] });
    fireEvent.click(screen.getByText('C'));
    expect(scrollTo).toHaveBeenCalled();
  });

  it('reveals a tab activated from outside the strip (shortcut, new tab)', () => {
    installState({ tabs, activeTabId: 'a' });
    const { container, rerender } = render(<TabManager />);
    const scrollTo = layout(container, { c: [450, 600] });
    installState({ tabs, activeTabId: 'c' });
    rerender(<TabManager />);
    expect(scrollTo).toHaveBeenCalledWith({ left: 100 + 100 + TAB_REVEAL_MARGIN_PX, behavior: 'smooth' });
  });

  it('leaves the strip alone when the tab is already comfortably visible', () => {
    installState({ tabs, activeTabId: 'a' });
    const { container } = render(<TabManager />);
    const scrollTo = layout(container, { b: [200, 300] });
    fireEvent.click(screen.getByText('B'));
    expect(scrollTo).not.toHaveBeenCalled();
  });

  // Scrolling off 0 mounts the left scroll button, which narrows the strip
  // mid-scroll.
  describe('when the strip resizes after a reveal', () => {
    let resize: () => void = () => {};
    let observed: Element[] = [];
    beforeEach(() => {
      observed = [];
      vi.stubGlobal('ResizeObserver', class {
        constructor(cb: () => void) { resize = () => act(() => { cb(); }); }
        observe(el: Element) { observed.push(el); }
        disconnect() {}
      });
    });

    // A tab can widen on its own (its title lands in a store, not in `tabs`), so
    // no scroll fires.
    it('re-reveals the active tab when the tabs themselves grow', () => {
      installState({ tabs, activeTabId: 'c' });
      const { container } = render(<TabManager />);
      const scrollTo = layout(container, { c: [450, 600] });
      fireEvent.click(screen.getByText('C'));
      const row = container.querySelector('[data-testid="tab-strip-content"]');
      expect(row).not.toBeNull();
      expect(observed).toContain(row);
      scrollTo.mockClear();
      resize();
      expect(scrollTo).toHaveBeenCalled();
    });
    afterEach(() => { vi.unstubAllGlobals(); });

    function narrow(container: HTMLElement, tabRect: [number, number], tabId = 'c') {
      const strip = container.querySelector<HTMLElement>('[data-testid="tab-strip-scroll"]')!;
      Object.defineProperty(strip, 'clientWidth', { configurable: true, value: 470 });
      place(container.querySelector<HTMLElement>(`[data-tab-id="${tabId}"]`)!, 100 + tabRect[0], 100 + tabRect[1]);
    }

    it('re-reveals the tab it was revealing', () => {
      installState({ tabs, activeTabId: 'c' });
      const { container } = render(<TabManager />);
      const scrollTo = layout(container, { c: [450, 600] });
      fireEvent.click(screen.getByText('C'));
      narrow(container, [370, 520]);
      scrollTo.mockClear();
      resize();
      expect(scrollTo).toHaveBeenCalledWith({ left: 100 + 50 + TAB_REVEAL_MARGIN_PX, behavior: 'smooth' });
    });

    it('re-checks the scroll arrows when the strip resizes without scrolling', () => {
      installState({ tabs, activeTabId: 'c' });
      const { container } = render(<TabManager />);
      const strip = container.querySelector<HTMLElement>('[data-testid="tab-strip-scroll"]')!;
      strip.scrollTo = vi.fn();
      const size = (scrollLeft: number, clientWidth: number) => {
        strip.scrollLeft = scrollLeft;
        Object.defineProperty(strip, 'clientWidth', { configurable: true, value: clientWidth });
        Object.defineProperty(strip, 'scrollWidth', { configurable: true, value: 800 });
      };
      size(270, 500);
      fireEvent.scroll(strip);
      expect(screen.queryByTitle('Scroll tabs right')).not.toBeNull();
      size(270, 530);
      resize();
      expect(screen.queryByTitle('Scroll tabs right')).toBeNull();
    });

    describe('measuring overflow without the arrows’ own width', () => {
      function strip(container: HTMLElement) {
        const el = container.querySelector<HTMLElement>('[data-testid="tab-strip-scroll"]')!;
        el.scrollTo = vi.fn();
        return el;
      }
      const size = (el: HTMLElement, scrollLeft: number, clientWidth: number, scrollWidth: number) => {
        el.scrollLeft = scrollLeft;
        Object.defineProperty(el, 'clientWidth', { configurable: true, value: clientWidth });
        Object.defineProperty(el, 'scrollWidth', { configurable: true, value: scrollWidth });
      };
      const sizeSlots = () => {
        for (const side of ['left', 'right']) {
          screen.getByTestId(`tab-scroll-slot-${side}`).getBoundingClientRect = () => rect(0, 32);
        }
      };

      // A slot that came and went mid-scroll moved the end of the strip, so reaching it took two clicks.
      it('keeps both slots at either end, so scrolling never resizes the strip', () => {
        installState({ tabs, activeTabId: 'b' });
        const { container } = render(<TabManager />);
        const el = strip(container);
        for (const [scrollLeft, left, right] of [[0, false, true], [100, true, true], [200, true, false]] as const) {
          size(el, scrollLeft, 700, 900);
          fireEvent.scroll(el);
          expect(screen.queryByTitle('Scroll tabs left') !== null).toBe(left);
          expect(screen.queryByTitle('Scroll tabs right') !== null).toBe(right);
          expect(screen.getByTestId('tab-scroll-slot-left').className.split(' ')).toContain('w-8');
          expect(screen.getByTestId('tab-scroll-slot-right').className.split(' ')).toContain('w-8');
        }
      });

      it('drops the right arrow when the tabs would fit without it', () => {
        installState({ tabs, activeTabId: 'b' });
        const { container } = render(<TabManager />);
        const el = strip(container);
        size(el, 0, 700, 900);
        fireEvent.scroll(el);
        sizeSlots();
        // Last tab closed: 790px of tabs, 736px of strip between two 32px slots.
        size(el, 0, 736, 790);
        resize();
        expect(screen.queryByTitle('Scroll tabs right')).toBeNull();
      });

      it('drops both arrows when the tabs would fit without either', () => {
        installState({ tabs, activeTabId: 'b' });
        const { container } = render(<TabManager />);
        const el = strip(container);
        size(el, 100, 600, 900);
        fireEvent.scroll(el);
        sizeSlots();
        size(el, 10, 700, 760);
        resize();
        expect(screen.queryByTitle('Scroll tabs left')).toBeNull();
        expect(screen.queryByTitle('Scroll tabs right')).toBeNull();
        expect(screen.queryByTestId('tab-scroll-slot-left')).toBeNull();
      });

      it('keeps the right arrow while the tabs overflow even without it', () => {
        installState({ tabs, activeTabId: 'b' });
        const { container } = render(<TabManager />);
        const el = strip(container);
        size(el, 0, 700, 900);
        fireEvent.scroll(el);
        sizeSlots();
        size(el, 0, 736, 820);
        resize();
        expect(screen.queryByTitle('Scroll tabs right')).not.toBeNull();
      });
    });

    it('stops following once the user scrolls the strip themselves', () => {
      installState({ tabs, activeTabId: 'c' });
      const { container } = render(<TabManager />);
      const scrollTo = layout(container, { c: [450, 600] });
      fireEvent.click(screen.getByText('C'));
      fireEvent.wheel(container.querySelector('[data-testid="tab-strip-scroll"]')!, { deltaX: 40 });
      narrow(container, [370, 520]);
      scrollTo.mockClear();
      resize();
      expect(scrollTo).not.toHaveBeenCalled();
    });
  });

  it('keeps the + button outside the scrolling strip so it is never scrolled away', () => {
    installState({ tabs });
    const { container } = render(<TabManager />);
    const strip = container.querySelector('[data-testid="tab-strip-scroll"]')!;
    const newBtn = container.querySelector('button[title^="New project"]')!;
    expect(newBtn).not.toBeNull();
    expect(strip.contains(newBtn)).toBe(false);
  });
});

describe('TabManager — keyboard-shortcut window events', () => {
  it('switch-to-tab event with a tabId switches to that tab', () => {
    const { switchToTab } = installState({
      tabs: [
        makeTab({ id: 'a', type: 'chat', title: 'A' }),
        makeTab({ id: 'b', type: 'chat', title: 'B' }),
      ],
      activeTabId: 'a',
    });

    render(<TabManager />);
    window.dispatchEvent(new CustomEvent('switch-to-tab', { detail: { tabId: 'b' } }));
    expect(switchToTab).toHaveBeenCalledWith('b');
  });

  it('create-chat-tab event creates a new projects tab', () => {
    const { createProjectsTab } = installState({ tabs: [] });
    render(<TabManager />);
    window.dispatchEvent(new CustomEvent('create-chat-tab'));
    expect(createProjectsTab).toHaveBeenCalledTimes(1);
  });

  it('close-current-tab event closes the active tab', async () => {
    const { closeTab } = installState({
      tabs: [makeTab({ id: 'active', type: 'chat', title: 'Active' })],
      activeTabId: 'active',
    });
    render(<TabManager />);
    await act(async () => {
      window.dispatchEvent(new CustomEvent('close-current-tab'));
      // The handler is async; flush the microtask queue.
      await Promise.resolve();
    });
    expect(closeTab).toHaveBeenCalledWith('active');
  });

  it('close-current-tab is a no-op when no tab is active', async () => {
    const { closeTab } = installState({ tabs: [], activeTabId: null });
    render(<TabManager />);
    await act(async () => {
      window.dispatchEvent(new CustomEvent('close-current-tab'));
      await Promise.resolve();
    });
    expect(closeTab).not.toHaveBeenCalled();
  });

  it('switch-to-next-tab wraps from the last tab to the first', () => {
    const { switchToTab } = installState({
      tabs: [
        makeTab({ id: 'a', type: 'chat', title: 'A' }),
        makeTab({ id: 'b', type: 'chat', title: 'B' }),
      ],
      activeTabId: 'b', // last → wraps to 'a'
    });
    render(<TabManager />);
    window.dispatchEvent(new CustomEvent('switch-to-next-tab'));
    expect(switchToTab).toHaveBeenCalledWith('a');
  });

  it('switch-to-previous-tab wraps from the first tab to the last', () => {
    const { switchToTab } = installState({
      tabs: [
        makeTab({ id: 'a', type: 'chat', title: 'A' }),
        makeTab({ id: 'b', type: 'chat', title: 'B' }),
      ],
      activeTabId: 'a', // first → wraps to 'b'
    });
    render(<TabManager />);
    window.dispatchEvent(new CustomEvent('switch-to-previous-tab'));
    expect(switchToTab).toHaveBeenCalledWith('b');
  });

  it('switch-to-tab-by-index switches to the tab at the given index', () => {
    const { switchToTab } = installState({
      tabs: [
        makeTab({ id: 'a', type: 'chat', title: 'A' }),
        makeTab({ id: 'b', type: 'chat', title: 'B' }),
        makeTab({ id: 'c', type: 'chat', title: 'C' }),
      ],
      activeTabId: 'a',
    });
    render(<TabManager />);
    window.dispatchEvent(new CustomEvent('switch-to-tab-by-index', { detail: { index: 2 } }));
    expect(switchToTab).toHaveBeenCalledWith('c');
  });

  it('switch-to-tab-by-index is a no-op for out-of-range indices', () => {
    const { switchToTab } = installState({
      tabs: [makeTab({ id: 'a', type: 'chat', title: 'A' })],
      activeTabId: 'a',
    });
    render(<TabManager />);
    window.dispatchEvent(new CustomEvent('switch-to-tab-by-index', { detail: { index: 99 } }));
    expect(switchToTab).not.toHaveBeenCalled();
  });

  it('removes all window listeners on unmount', () => {
    const { switchToTab } = installState({
      tabs: [makeTab({ id: 'a', type: 'chat', title: 'A' })],
      activeTabId: 'a',
    });
    const { unmount } = render(<TabManager />);
    unmount();
    window.dispatchEvent(new CustomEvent('switch-to-tab', { detail: { tabId: 'a' } }));
    expect(switchToTab).not.toHaveBeenCalled();
  });
});

describe('account glyph merges into the chat tab icon', () => {
  it('renders the merged glyph and drops the separate chip on a chat tab', () => {
    installState({
      tabs: [makeTab({ id: 'a', type: 'chat', title: 'With Acct', accountName: 'work' })],
      activeTabId: 'a',
    });

    render(<TabManager />);
    expect(screen.getAllByTestId('account-tab-glyph').length).toBe(1);
    expect(screen.getAllByTitle('work').length).toBe(1);
  });

  it('leaves non-chat tabs on the plain icon plus the account chip', () => {
    installState({
      tabs: [makeTab({ id: 'b', type: 'projects', title: 'Projects', accountName: 'work' })],
      activeTabId: 'b',
    });

    render(<TabManager />);
    expect(screen.queryByTestId('account-tab-glyph')).toBeNull();
    expect(screen.getAllByTitle('work').length).toBe(1);
  });

  it('falls back to the plain icon when a chat tab has no account', () => {
    installState({
      tabs: [makeTab({ id: 'a', type: 'chat', title: 'No Acct' })],
      activeTabId: 'a',
    });

    render(<TabManager />);
    expect(screen.queryByTestId('account-tab-glyph')).toBeNull();
  });
});

describe('tab strip density', () => {
  const titleNode = (customTitle: string) =>
    ({ kind: 'custom-title', raw: { type: 'custom-title', customTitle }, sessionId: 's' }) as unknown as JsonlNode;

  afterEach(() => { useClaudeSessionStore.getState().__resetForTests(); });

  it('expanded shows the session name as a second line', () => {
    density.current = 'expanded';
    useClaudeSessionStore.getState().setMessages('a', [titleNode('Refactor the parser')]);
    installState({ tabs: [makeTab({ id: 'a', type: 'chat', title: 'omnifex' })] });

    render(<TabManager />);
    expect(screen.getByTestId('tab-session-name').textContent).toBe('Refactor the parser');
  });

  it('compact drops the second line but keeps it on hover', () => {
    density.current = 'compact';
    useClaudeSessionStore.getState().setMessages('a', [titleNode('Refactor the parser')]);
    installState({ tabs: [makeTab({ id: 'a', type: 'chat', title: 'omnifex' })] });

    const { container } = render(<TabManager />);
    expect(screen.queryByTestId('tab-session-name')).toBeNull();
    expect(container.querySelector('[data-tab-id="a"]')?.getAttribute('title')).toBe(
      'Refactor the parser',
    );
  });
});

describe('tab max width', () => {
  const titleNode = (customTitle: string) =>
    ({ kind: 'custom-title', raw: { type: 'custom-title', customTitle }, sessionId: 's' }) as unknown as JsonlNode;

  afterEach(() => { useClaudeSessionStore.getState().__resetForTests(); });

  // jsdom has no layout, so these pin the width cap and the truncation.
  it('caps the tab at the configured max width', () => {
    maxWidth.current = 300;
    installState({ tabs: [makeTab({ id: 'a', type: 'chat', title: 'omnifex' })] });

    const { container } = render(<TabManager />);
    const tab = container.querySelector<HTMLElement>('[data-tab-id="a"]');
    expect(tab?.style.maxWidth).toBe('300px');
  });

  it('draws a diff tab like a session tab: project and "(diff)" on top, its repo beneath, with the status bar\'s repos icon', () => {
    installState({ tabs: [makeTab({ id: 'd', type: 'diff', title: 'encompass', subtitle: 'Backend', projectPath: '/p/Backend' })] });

    const { container } = render(<TabManager />);
    expect(screen.getByTestId('tab-project-name').textContent).toBe('encompass (diff)');
    expect(screen.getByTestId('tab-project-name').className).toBe('truncate font-medium');
    const repo = screen.getByTestId('tab-session-name');
    expect(repo.textContent).toBe('Backend');
    expect(repo.className).toContain('text-[11px] font-normal text-muted-foreground');
    expect(repo.className).toContain('whitespace-nowrap');
    const icon = container.querySelector('[data-tab-id="d"] svg.lucide-git-pull-request');
    expect(icon?.getAttribute('class')).toContain('text-purple-400');
    expect(icon?.parentElement?.className).toContain('self-start');
  });

  it('keeps an unnamed session\'s project name on the top line instead of floating in the middle', () => {
    installState({ tabs: [makeTab({ id: 'a', type: 'chat', title: 'omnifex' })] });
    render(<TabManager />);
    expect(screen.queryByTestId('tab-session-name')).toBeNull();
    const column = screen.getByTestId('tab-project-name').parentElement!;
    expect(column.className).toContain('justify-start');
    expect(column.className).not.toContain('justify-center');
  });

  it('centers the name of a tab that only ever has one line', () => {
    installState({ tabs: [makeTab({ id: 's', type: 'settings', title: 'Settings' })] });
    render(<TabManager />);
    expect(screen.getByTestId('tab-project-name').parentElement!.className).toContain('justify-center');
  });

  it('shows a diff tab\'s whole repo name: the tab width limit does not apply to it', () => {
    maxWidth.current = 300;
    installState({ tabs: [
      makeTab({ id: 'a', type: 'chat', title: 'encompass' }),
      makeTab({ id: 'd', type: 'diff', title: 'encompass', subtitle: 'encompass-platform-frontend', projectPath: '/p/fe' }),
    ] });

    const { container } = render(<TabManager />);
    expect(container.querySelector<HTMLElement>('[data-tab-id="a"]')?.style.maxWidth).toBe('300px');
    expect(container.querySelector<HTMLElement>('[data-tab-id="d"]')?.style.maxWidth).toBe('');
  });

  it('truncates the project and session names instead of widening the tab', () => {
    useClaudeSessionStore.getState().setMessages('a', [titleNode('Slash-commands symlink skill folders')]);
    installState({ tabs: [makeTab({ id: 'a', type: 'chat', title: 'omnifex' })] });

    render(<TabManager />);
    expect(screen.getByTestId('tab-session-name').className).toContain('truncate');
    expect(screen.getByTestId('tab-project-name').className).toContain('truncate');
  });
});
