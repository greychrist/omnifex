// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, cleanup, screen, fireEvent, act } from '@testing-library/react';
import type { Tab } from '@/contexts/TabContext';

const project = { id: '-repo-alpha', path: '/repo/alpha', sessions: ['s1'], created_at: 0, most_recent_session: 0, path_exists: true };
const hiddenOne = { id: '-repo-ghost', path: '/repo/ghost', sessions: [], created_at: 0, path_exists: true };

let tabs: Tab[] = [];
let activeTabId = 't1';
let rerender: () => void = () => {};
const updateTab = vi.fn((id: string, patch: Partial<Tab>) => {
  tabs = tabs.map((t) => (t.id === id ? { ...t, ...patch } : t));
  rerender();
});
vi.mock('@/hooks/useTabState', () => ({
  useTabState: () => ({
    tabs, activeTabId, updateTab,
    createChatTab: vi.fn(), findTabBySessionId: vi.fn(), closeTab: vi.fn(),
  }),
}));

let resolveSessions: (s: unknown[]) => void = () => {};
vi.mock('@/lib/api', () => ({
  api: {
    listProjects: vi.fn(async () => [project]),
    getProjectSessions: vi.fn(() => new Promise((r) => { resolveSessions = r; })),
    resolveAccountForProject: vi.fn(async () => ({ claude: null, codex: null })),
    stopSession: vi.fn(async () => {}),
    setProjectHidden: vi.fn(async () => {}),
    listHiddenProjects: vi.fn(async () => [hiddenOne]),
    deleteProject: vi.fn(async () => ({ trashed: true, purgedAccounts: ['Personal'] })),
  },
}));

vi.mock('@/components/ProjectList', () => ({
  ProjectList: ({ projects, onProjectClick, onHide, onDelete, hiddenProjects = [], onUnhide, isProjectOpen }: {
    projects: typeof project[];
    onProjectClick: (p: typeof project) => void;
    onHide?: (p: typeof project) => void;
    onDelete?: (p: typeof project) => void;
    hiddenProjects?: typeof project[];
    onUnhide?: (p: typeof project) => void;
    isProjectOpen?: (p: typeof project) => boolean;
  }) => (
    <div data-testid="project-list">
      {projects.map((p) => (
        <div key={p.id}>
          <button onClick={() => { onProjectClick(p); }}>{p.path}</button>
          <button onClick={() => { onHide?.(p); }}>hide {p.path}</button>
          <button onClick={() => { onDelete?.(p); }}>delete {p.path}</button>
          {isProjectOpen?.(p) && <span>open {p.path}</span>}
        </div>
      ))}
      {hiddenProjects.map((p) => (
        <button key={p.id} onClick={() => { onUnhide?.(p); }}>unhide {p.path}</button>
      ))}
    </div>
  ),
}));
vi.mock('@/components/SessionList', () => ({
  SessionList: ({ sessions }: { sessions: { id: string }[] }) => (
    <ul data-testid="session-list">{sessions.map((s) => <li key={s.id}>{s.id}</li>)}</ul>
  ),
}));
vi.mock('@/components/NewSessionForm', () => ({ NewSessionForm: () => null }));
vi.mock('@/components/ProjectReposDialog', () => ({ ProjectReposCard: () => null }));
vi.mock('@/components/AgentSession', () => ({ AgentSession: () => <div data-testid="chat" /> }));
vi.mock('@/hooks/useCodexAuthStatus', () => ({ useCodexAuthStatus: () => null }));

import { TabContent } from '../TabContent';
import { api } from '@/lib/api';
import { __resetProjectsCacheForTests, getCachedProjects } from '@/lib/projectsCache';

function mount() {
  // No TooltipProvider: the app mounts none above TabContent either.
  const view = render(<TabContent />);
  rerender = () => { view.rerender(<TabContent />); };
  return view;
}
const projectsTab = (extra: Partial<Tab> = {}): Tab => ({ id: 't1', type: 'projects', title: 'Projects', agent: 'claude', status: 'idle', hasUnsavedChanges: false, order: 0, createdAt: new Date(), updatedAt: new Date(), ...extra });

beforeEach(() => { __resetProjectsCacheForTests(); });
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('TabContent — projects tab', () => {
  it('opens a project\'s sessions page at once and fills the list when it arrives', async () => {
    tabs = [projectsTab()];
    mount();
    fireEvent.click(await screen.findByText('/repo/alpha'));
    expect(await screen.findByRole('button', { name: 'Back to Projects' })).toBeTruthy();
    expect(screen.getByTestId('sessions-loading')).toBeTruthy();
    await act(async () => { resolveSessions([{ id: 'sess-1' }]); });
    expect(screen.queryByTestId('sessions-loading')).toBeNull();
    expect(screen.getByText('sess-1')).toBeTruthy();
  });

  it('backing out of a session lands on that project\'s sessions page, not the projects list', async () => {
    tabs = [{ ...projectsTab(), type: 'chat', title: 'alpha', initialProjectPath: '/repo/alpha' }];
    mount();
    await act(async () => { window.dispatchEvent(new CustomEvent('back-to-project', { detail: { projectPath: '/repo/alpha' } })); });
    expect(tabs[0].type).toBe('projects');
    expect(await screen.findByRole('button', { name: 'Back to Projects' })).toBeTruthy();
    expect(api.getProjectSessions).toHaveBeenCalledWith('-repo-alpha', '/repo/alpha');
    expect(tabs[0].title).toBe('alpha: Sessions');
    expect(tabs[0].returnToProjectPath).toBeUndefined();
  });

  it('shows the last list it fetched while a new projects tab refreshes', async () => {
    tabs = [projectsTab()];
    const first = mount();
    await screen.findByText('/repo/alpha');
    first.unmount();
    vi.mocked(api.listProjects).mockImplementationOnce(() => new Promise(() => {}));
    tabs = [projectsTab({ id: 't2' })];
    activeTabId = 't2';
    mount();
    expect(screen.getByText('/repo/alpha')).toBeTruthy();
    activeTabId = 't1';
  });

  it('hiding a project drops it from the list and the cache and adds it to the hidden list', async () => {
    tabs = [projectsTab()];
    mount();
    const target = await screen.findByText('hide /repo/alpha');
    await act(async () => { fireEvent.click(target); });
    expect(api.setProjectHidden).toHaveBeenCalledWith('/repo/alpha', true);
    expect(screen.queryByText('/repo/alpha')).toBeNull();
    expect(getCachedProjects()?.some((p) => p.path === '/repo/alpha')).toBe(false);
    expect(screen.getByText('unhide /repo/alpha')).toBeTruthy();
  });

  it('puts the project back and says so when hiding it fails', async () => {
    tabs = [projectsTab()];
    vi.mocked(api.setProjectHidden).mockRejectedValueOnce(new Error('db locked'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mount();
    const hide = await screen.findByText('hide /repo/alpha');
    await act(async () => { fireEvent.click(hide); });
    expect(await screen.findByText('/repo/alpha')).toBeTruthy();
    expect(screen.getByText(/Failed to hide project: db locked/)).toBeTruthy();
  });

  it('un-hiding asks the daemon and reloads both lists', async () => {
    tabs = [projectsTab()];
    mount();
    const unhide = await screen.findByText('unhide /repo/ghost');
    vi.mocked(api.listProjects).mockClear();
    vi.mocked(api.listHiddenProjects).mockResolvedValueOnce([]);
    await act(async () => { fireEvent.click(unhide); });
    expect(api.setProjectHidden).toHaveBeenCalledWith('/repo/ghost', false);
    expect(api.listProjects).toHaveBeenCalled();
    expect(screen.queryByText('unhide /repo/ghost')).toBeNull();
  });

  it('deleting a project asks the daemon, then drops it from the list and the cache', async () => {
    tabs = [projectsTab()];
    mount();
    const target = await screen.findByText('delete /repo/alpha');
    await act(async () => { fireEvent.click(target); });
    expect(api.deleteProject).toHaveBeenCalledWith('/repo/alpha');
    expect(screen.queryByText('/repo/alpha')).toBeNull();
    expect(getCachedProjects()?.some((p) => p.path === '/repo/alpha')).toBe(false);
  });

  it('keeps the project and reports why when deleting it fails', async () => {
    tabs = [projectsTab()];
    vi.mocked(api.deleteProject).mockRejectedValueOnce(new Error('Could not move it to the Trash'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mount();
    const target = await screen.findByText('delete /repo/alpha');
    await act(async () => { fireEvent.click(target); });
    expect(screen.getByText('/repo/alpha')).toBeTruthy();
    expect(screen.getByText(/Failed to delete project: Could not move it to the Trash/)).toBeTruthy();
  });

  it('confirms a delete and says what went', async () => {
    tabs = [projectsTab()];
    mount();
    const target = await screen.findByText('delete /repo/alpha');
    await act(async () => { fireEvent.click(target); });
    expect(screen.getByText(/Deleted alpha\. The folder is in the Trash and its Claude Code history is gone \(Personal\)\./)).toBeTruthy();
  });

  it('says so when there was no Claude Code history left to delete', async () => {
    tabs = [projectsTab()];
    vi.mocked(api.deleteProject).mockResolvedValueOnce({ trashed: false, purgedAccounts: [] });
    mount();
    const target = await screen.findByText('delete /repo/alpha');
    await act(async () => { fireEvent.click(target); });
    expect(screen.getByText(/Deleted alpha\. Its folder was already gone, and there was no Claude Code history left to delete\./)).toBeTruthy();
  });

  it('treats a project with an open chat tab as open', async () => {
    tabs = [
      projectsTab(),
      { ...projectsTab({ id: 't2', type: 'chat', projectPath: '/repo/alpha', order: 1 }) },
    ];
    mount();
    expect(await screen.findByText('open /repo/alpha')).toBeTruthy();
  });
});
