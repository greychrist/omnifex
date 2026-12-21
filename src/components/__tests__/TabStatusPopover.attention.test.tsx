// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup, within } from '@testing-library/react';
import { TabStatusPopover } from '../TabStatusPopover';
import { TooltipProvider } from '@/components/ui/tooltip-modern';

let mockTabs: Record<string, unknown>[] = [];
vi.mock('@/contexts/TabContext', () => ({
  useTabContext: () => ({ tabs: mockTabs, setActiveTab: vi.fn(), addTab: vi.fn() }),
}));

let summaries: unknown[] = [];
vi.mock('@/lib/api', () => ({
  api: {
    listTabStatuses: () => Promise.resolve(summaries),
    onTabStatusesChanged: () => () => {},
  },
}));

const summary = (tabId: string, title: string, over: Record<string, unknown> = {}) => ({
  tabId, title, projectPath: `/r/${title}`, sessionId: `${tabId}-sid`, sessionStarted: true, busy: false,
  promptStatus: 'ready', mainTurnInFlight: false, activeAgents: 0,
  tasks: { total: 0, completed: 0, inProgress: 0 }, contextUsage: null, branch: null,
  files: { modified: 0, added: 0, deleted: 0, untracked: 0 }, status: 'idle', waitingFor: null, updatedAt: 1,
  ...over,
});

const chatTab = (id: string, over: Record<string, unknown> = {}) => ({
  id, type: 'chat', title: id, status: 'idle', hasUnsavedChanges: false, ...over,
});

beforeEach(() => {
  mockTabs = [
    chatTab('busy', { promptStatus: 'working' }),
    chatTab('asks', { waitingFor: 'permission' }),
    chatTab('done', { hasUnreadResult: true }),
  ];
  summaries = [
    summary('busy', 'busy', { promptStatus: 'working', busy: true }),
    summary('asks', 'asks', { waitingFor: 'permission', busy: true }),
    summary('done', 'done'),
  ];
});

afterEach(cleanup);

function renderPopover() {
  render(
    <TooltipProvider>
      <TabStatusPopover />
    </TooltipProvider>,
  );
}

describe('TabStatusPopover — attention', () => {
  it('badges the number of sessions that need you, not the ones that are only working', async () => {
    renderPopover();
    const badge = await screen.findByTestId('sessions-attention-count');
    expect(badge.textContent).toBe('2');
  });

  it('shows no badge while sessions are only working', async () => {
    mockTabs = [chatTab('busy', { promptStatus: 'working' })];
    summaries = [summary('busy', 'busy', { promptStatus: 'working', busy: true })];
    renderPopover();
    await waitFor(() => { expect(screen.getByTestId('sessions-trigger')).toBeTruthy(); });
    expect(screen.queryByTestId('sessions-attention-count')).toBeNull();
  });

  it("puts each tab's attention glyph on its row in the popover", async () => {
    renderPopover();
    fireEvent.click(screen.getByTestId('sessions-trigger'));
    const asks = (await screen.findByText('asks')).closest('button')!;
    expect(within(asks).getByLabelText('Permission request')).toBeTruthy();
    const done = screen.getByText('done').closest('button')!;
    expect(within(done).getByLabelText('Completed')).toBeTruthy();
    const busy = screen.getByText('busy').closest('button')!;
    expect(within(busy).queryByLabelText(/Permission request|Completed|Question waiting|Error/)).toBeNull();
  });

  it('counts needing attention in the popover header', async () => {
    renderPopover();
    fireEvent.click(screen.getByTestId('sessions-trigger'));
    await waitFor(() => { expect(screen.getByText(/2 need you/)).toBeTruthy(); });
  });
});
