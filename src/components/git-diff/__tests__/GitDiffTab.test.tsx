// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import type { SessionGitSnapshot } from '@/lib/api';

const startSessionGitWatch = vi.fn();
const stopSessionGitWatch = vi.fn();
const setSessionGitWatchVisible = vi.fn();
let pushSnapshot: ((s: SessionGitSnapshot) => void) | null = null;
const unsubscribe = vi.fn();

vi.mock('@/lib/api', () => ({
  api: {
    startSessionGitWatch: (...a: unknown[]) => startSessionGitWatch(...a),
    stopSessionGitWatch: (...a: unknown[]) => stopSessionGitWatch(...a),
    setSessionGitWatchVisible: (...a: unknown[]) => setSessionGitWatchVisible(...a),
    onSessionGitChanged: (_id: string, cb: (s: SessionGitSnapshot) => void) => {
      pushSnapshot = cb;
      return unsubscribe;
    },
  },
}));
vi.mock('../GitDiffView', () => ({
  GitDiffView: (p: { projectPath: string; label?: string; refreshToken?: string }) => (
    <div data-testid="view" data-path={p.projectPath} data-label={p.label ?? ''} data-token={p.refreshToken ?? ''} />
  ),
}));

import { GitDiffTab } from '../GitDiffTab';

const snapshot = (modified: number): SessionGitSnapshot => ({
  repos: [{
    name: '',
    root: { path: '/p', branch: 'main', counts: { modified, added: 0, renamed: 0, deleted: 0, untracked: 0 }, error: null },
    worktrees: [],
  }],
  foundCount: 1,
});

const token = (): string => screen.getByTestId('view').getAttribute('data-token') ?? '';

beforeEach(() => {
  pushSnapshot = null;
  startSessionGitWatch.mockReset().mockResolvedValue({ watchId: 'w1', snapshot: snapshot(1) });
  stopSessionGitWatch.mockReset().mockResolvedValue(undefined);
  setSessionGitWatchVisible.mockReset().mockResolvedValue(undefined);
  unsubscribe.mockReset();
  (window as unknown as { electronAPI: unknown }).electronAPI = { onEvent: () => () => {} };
});
afterEach(() => { cleanup(); });

describe('GitDiffTab', () => {
  it('shows the diff for its repo and watches that repo', async () => {
    render(<GitDiffTab projectPath="/p" label="omnifex" isActive />);
    expect(screen.getByTestId('view').getAttribute('data-path')).toBe('/p');
    expect(screen.getByTestId('view').getAttribute('data-label')).toBe('omnifex');
    await waitFor(() => { expect(startSessionGitWatch).toHaveBeenCalledExactlyOnceWith('/p'); });
  });

  it('refreshes the diff when the repo’s change counts move', async () => {
    render(<GitDiffTab projectPath="/p" isActive />);
    await waitFor(() => { expect(pushSnapshot).not.toBeNull(); });
    const before = token();
    act(() => { pushSnapshot!(snapshot(2)); });
    expect(token()).not.toBe(before);
  });

  it('keeps the diff as it is when a snapshot reports the same counts', async () => {
    render(<GitDiffTab projectPath="/p" isActive />);
    await waitFor(() => { expect(pushSnapshot).not.toBeNull(); });
    const before = token();
    act(() => { pushSnapshot!(snapshot(1)); });
    expect(token()).toBe(before);
  });

  it('refreshes when you come back to the tab: an edit to an already-changed file moves no count', async () => {
    const { rerender } = render(<GitDiffTab projectPath="/p" isActive />);
    await waitFor(() => { expect(pushSnapshot).not.toBeNull(); });
    const before = token();
    rerender(<GitDiffTab projectPath="/p" isActive={false} />);
    expect(token()).toBe(before);
    rerender(<GitDiffTab projectPath="/p" isActive />);
    expect(token()).not.toBe(before);
  });

  it('tells the watcher when the tab is hidden, so a background diff tab polls nothing', async () => {
    const { rerender } = render(<GitDiffTab projectPath="/p" isActive />);
    await waitFor(() => { expect(setSessionGitWatchVisible).toHaveBeenLastCalledWith('w1', true); });
    rerender(<GitDiffTab projectPath="/p" isActive={false} />);
    await waitFor(() => { expect(setSessionGitWatchVisible).toHaveBeenLastCalledWith('w1', false); });
  });

  it('stops watching when the tab closes', async () => {
    const { unmount } = render(<GitDiffTab projectPath="/p" isActive />);
    await waitFor(() => { expect(pushSnapshot).not.toBeNull(); });
    unmount();
    expect(unsubscribe).toHaveBeenCalled();
    expect(stopSessionGitWatch).toHaveBeenCalledWith('w1');
  });

  it('still shows the diff when the watch cannot start', async () => {
    startSessionGitWatch.mockRejectedValue(new Error('not a repo'));
    render(<GitDiffTab projectPath="/p" isActive />);
    await waitFor(() => { expect(startSessionGitWatch).toHaveBeenCalled(); });
    expect(screen.getByTestId('view')).toBeTruthy();
  });
});
