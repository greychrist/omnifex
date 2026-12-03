// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';

const api = vi.hoisted(() => ({
  getProjectRepos: vi.fn(),
  setProjectRepoWatched: vi.fn(),
  setProjectRepoScanDepth: vi.fn(),
  removeProjectRepo: vi.fn(),
  addProjectRepo: vi.fn(async () => {}),
  getHomeDirectory: vi.fn(async () => '/Users/me'),
  onProjectReposChanged: vi.fn(() => () => {}),
  listBranchColors: vi.fn(async () => []),
  listGitBranches: vi.fn(async () => ['main']),
  upsertBranchColor: vi.fn(),
  deleteBranchColor: vi.fn(),
  listRepoAliases: vi.fn(async (): Promise<Record<string, string>> => ({ '/p/api': 'backend' })),
  setRepoAlias: vi.fn(async () => {}),
  onRepoAliasesChanged: vi.fn(() => () => {}),
}));
vi.mock('@/lib/api', () => ({ api }));

import { ProjectReposDialog } from '../ProjectReposDialog';

const repos = {
  scanDepth: 1,
  rootIsRepo: true,
  rootPath: '/p',
  truncated: false,
  repos: [
    { path: '/p/api', name: 'api', watched: true, missing: false, external: false },
    { path: '/p/web', name: 'web', watched: false, missing: false, external: false },
    { path: '/p/gone', name: 'gone', watched: true, missing: true, external: false },
  ],
};

const showOpenDialog = vi.fn<(o: unknown) => Promise<string[] | null>>();

beforeEach(() => {
  for (const f of Object.values(api)) f.mockClear();
  api.getProjectRepos.mockResolvedValue(repos);
  api.addProjectRepo.mockReset().mockResolvedValue(undefined);
  showOpenDialog.mockReset().mockResolvedValue(null);
  (window as unknown as { electronAPI: unknown }).electronAPI = { showOpenDialog };
});
afterEach(() => { cleanup(); });

function open() {
  render(<ProjectReposDialog projectPath="/p" open onOpenChange={() => {}} />);
}

describe('ProjectReposDialog', () => {
  it('lists the project folder first with its watch locked on', async () => {
    open();
    const root = await screen.findByRole('switch', { name: /watch p$/i });
    expect(root.getAttribute('aria-checked')).toBe('true');
    expect((root as HTMLButtonElement).disabled).toBe(true);
  });

  it('turns watching on for a repo', async () => {
    open();
    fireEvent.click(await screen.findByRole('switch', { name: /watch web/i }));
    await waitFor(() => { expect(api.setProjectRepoWatched).toHaveBeenCalledWith('/p', '/p/web', true); });
  });

  it('changes the scan depth and rescans', async () => {
    open();
    fireEvent.change(await screen.findByLabelText(/scan depth/i), { target: { value: '3' } });
    await waitFor(() => { expect(api.setProjectRepoScanDepth).toHaveBeenCalledWith('/p', 3); });
    await waitFor(() => { expect(api.getProjectRepos).toHaveBeenCalledTimes(2); });
  });

  it('marks a missing repo and offers to remove it', async () => {
    open();
    expect(await screen.findByText(/missing/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /remove gone/i }));
    await waitFor(() => { expect(api.removeProjectRepo).toHaveBeenCalledWith('/p', '/p/gone'); });
  });

  it('shows a repo\'s branch colors when expanded', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: /branch colors for api/i }));
    await waitFor(() => { expect(api.listBranchColors).toHaveBeenCalledWith('/p/api'); });
  });

  it('warns when discovery was cut short', async () => {
    api.getProjectRepos.mockResolvedValue({ ...repos, truncated: true });
    open();
    expect(await screen.findByText(/showing the first 50 repos/i)).toBeTruthy();
  });

  it('puts the path on its own line under the full, untruncated name', async () => {
    open();
    const name = await screen.findByText('api');
    expect(name.className).not.toContain('truncate');
    const path = screen.getByText('/p/api');
    expect(path.className).not.toContain('truncate');
    expect(name.parentElement!.contains(path)).toBe(false);
    expect(name.closest('[data-repo-row-text]')!.contains(path)).toBe(true);
  });

  it('shortens the home folder in the path to ~', async () => {
    api.getProjectRepos.mockResolvedValue({
      ...repos,
      repos: [{ path: '/Users/someone/Repos/x', name: 'x', watched: false, missing: false }],
    });
    open();
    expect(await screen.findByText('~/Repos/x')).toBeTruthy();
  });

  it('shows each repo\'s alias in its own field, the folder name as placeholder', async () => {
    open();
    const field = await screen.findByRole('textbox', { name: /alias for api/i });
    await waitFor(() => { expect((field as HTMLInputElement).value).toBe('backend'); });
    const web = screen.getByRole<HTMLInputElement>('textbox', { name: /alias for web/i });
    expect(web.value).toBe('');
    expect(web.placeholder).toBe('web');
  });

  it('saves an alias when the field loses focus', async () => {
    open();
    const web = await screen.findByRole('textbox', { name: /alias for web/i });
    fireEvent.change(web, { target: { value: 'site' } });
    fireEvent.blur(web);
    await waitFor(() => { expect(api.setRepoAlias).toHaveBeenCalledWith('/p/web', 'site'); });
  });

  it('saves on Enter and does not save an unchanged alias', async () => {
    open();
    const field = await screen.findByRole('textbox', { name: /alias for api/i });
    await waitFor(() => { expect((field as HTMLInputElement).value).toBe('backend'); });
    fireEvent.blur(field);
    expect(api.setRepoAlias).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: '' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    await waitFor(() => { expect(api.setRepoAlias).toHaveBeenCalledWith('/p/api', ''); });
  });

  describe('repos outside the project folder', () => {
    it('adds a folder picked in the folder dialog, then rescans', async () => {
      showOpenDialog.mockResolvedValue(['/Users/me/.claude-personal']);
      open();
      fireEvent.click(await screen.findByRole('button', { name: /add repo/i }));
      await waitFor(() => { expect(api.addProjectRepo).toHaveBeenCalledWith('/p', '/Users/me/.claude-personal'); });
      expect(showOpenDialog.mock.calls[0][0]).toMatchObject({ properties: ['openDirectory', 'showHiddenFiles'] });
      await waitFor(() => { expect(api.getProjectRepos).toHaveBeenCalledTimes(2); });
    });

    it('adds nothing when the dialog is cancelled', async () => {
      open();
      fireEvent.click(await screen.findByRole('button', { name: /add repo/i }));
      await waitFor(() => { expect(showOpenDialog).toHaveBeenCalled(); });
      expect(api.addProjectRepo).not.toHaveBeenCalled();
    });

    it('says why a folder was refused', async () => {
      showOpenDialog.mockResolvedValue(['/Users/me/plain']);
      api.addProjectRepo.mockRejectedValue(new Error('Not a git repo: /Users/me/plain'));
      open();
      fireEvent.click(await screen.findByRole('button', { name: /add repo/i }));
      expect(await screen.findByText(/not a git repo/i)).toBeTruthy();
    });

    it('offers both watching and removal for an outside repo', async () => {
      api.getProjectRepos.mockResolvedValue({
        ...repos,
        repos: [{ path: '/Users/me/.claude-work', name: '~/.claude-work', watched: false, missing: false, external: true }],
      });
      open();
      expect(await screen.findByRole('switch', { name: /watch ~\/\.claude-work/i })).toBeTruthy();
      expect(screen.getByText(/outside project/i)).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: /remove ~\/\.claude-work/i }));
      await waitFor(() => { expect(api.removeProjectRepo).toHaveBeenCalledWith('/p', '/Users/me/.claude-work'); });
    });
  });
});
