// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, cleanup, screen, fireEvent, waitFor } from '@testing-library/react';

const listGitChangedFiles = vi.fn();
const getGitFileDiff = vi.fn();
const getGitDefaultBase = vi.fn();
const listGitBranches = vi.fn();

vi.mock('@/lib/api', () => ({
  api: {
    listGitChangedFiles: (...a: unknown[]) => listGitChangedFiles(...a),
    getGitFileDiff: (...a: unknown[]) => getGitFileDiff(...a),
    getGitDefaultBase: (...a: unknown[]) => getGitDefaultBase(...a),
    listGitBranches: (...a: unknown[]) => listGitBranches(...a),
  },
}));
vi.mock('react-syntax-highlighter', () => ({
  Prism: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));
vi.mock('@/hooks', () => ({ useTheme: () => ({ theme: 'dark' }) }));

import { GitDiffOverlay } from '@/components/git-diff/GitDiffOverlay';
import type { GitChangedFile } from '@/lib/api';

const f = (path: string, over: Partial<GitChangedFile> = {}): GitChangedFile => ({
  path,
  status: 'modified',
  staged: false,
  ...over,
});

function patchFor(path: string, adds = 1, dels = 1): string {
  const lines = [
    `diff --git a/${path} b/${path}`,
    `--- a/${path}`,
    `+++ b/${path}`,
    '@@ -10,2 +10,2 @@',
  ];
  for (let i = 0; i < dels; i++) lines.push(`-old${i}-${path}`);
  for (let i = 0; i < adds; i++) lines.push(`+new${i}-${path}`);
  lines.push('');
  return lines.join('\n');
}

beforeEach(() => {
  listGitChangedFiles.mockReset();
  getGitFileDiff.mockReset();
  listGitChangedFiles.mockResolvedValue([]);
  getGitFileDiff.mockResolvedValue('');
  getGitDefaultBase.mockReset();
  listGitBranches.mockReset();
  getGitDefaultBase.mockResolvedValue(null);
  listGitBranches.mockResolvedValue([]);
});

afterEach(() => { cleanup(); });

const renderOverlay = (props: Partial<React.ComponentProps<typeof GitDiffOverlay>> = {}) => {
  const onClose = vi.fn();
  const utils = render(
    <GitDiffOverlay projectPath="/p" onClose={onClose} {...props} />,
  );
  return { onClose, ...utils };
};

describe('GitDiffOverlay', () => {
  describe('loading the file list', () => {
    it('names the worktree it is showing, when given one', async () => {
      renderOverlay({ projectPath: '/wt', label: 'feat/a' });
      expect(screen.getByText('feat/a')).toBeTruthy();
      await waitFor(() => {
        expect(listGitChangedFiles).toHaveBeenCalledWith('/wt');
      });
    });

    it('reads the changed files for the project', async () => {
      renderOverlay();
      await waitFor(() => {
        expect(listGitChangedFiles).toHaveBeenCalledWith('/p');
      });
    });

    it('shows the files in the navigator', async () => {
      listGitChangedFiles.mockResolvedValue([f('src/a.ts'), f('src/b.ts')]);
      renderOverlay();
      expect(await screen.findByText('a.ts')).toBeTruthy();
      expect(screen.getByText('b.ts')).toBeTruthy();
    });

    it('says the tree is clean when nothing changed', async () => {
      listGitChangedFiles.mockResolvedValue([]);
      renderOverlay();
      expect(await screen.findByText(/no changes/i)).toBeTruthy();
    });

    it('reports a failed read instead of claiming the tree is clean', async () => {
      listGitChangedFiles.mockRejectedValue(new Error('git exploded'));
      renderOverlay();
      expect(await screen.findByText(/could not read/i)).toBeTruthy();
    });
  });

  describe('selecting a file', () => {
    it('opens the first file automatically so the pane is never blank', async () => {
      listGitChangedFiles.mockResolvedValue([f('src/a.ts'), f('src/b.ts')]);
      getGitFileDiff.mockImplementation((_p: string, path: string) =>
        Promise.resolve(patchFor(path)),
      );
      renderOverlay();

      await waitFor(() => {
        expect(getGitFileDiff).toHaveBeenCalledWith('/p', 'src/a.ts', 3, {});
      });
      expect(await screen.findByText('new0-src/a.ts')).toBeTruthy();
    });

    it('loads the patch for a file that is clicked', async () => {
      listGitChangedFiles.mockResolvedValue([f('src/a.ts'), f('src/b.ts')]);
      getGitFileDiff.mockImplementation((_p: string, path: string) =>
        Promise.resolve(patchFor(path)),
      );
      renderOverlay();
      await screen.findByText('new0-src/a.ts');

      fireEvent.click(screen.getByText('b.ts'));
      expect(await screen.findByText('new0-src/b.ts')).toBeTruthy();
    });

    it('shows the selected file path in the header', async () => {
      listGitChangedFiles.mockResolvedValue([f('src/deep/a.ts')]);
      getGitFileDiff.mockResolvedValue(patchFor('src/deep/a.ts'));
      renderOverlay();
      expect(await screen.findByTestId('diff-header-path')).toHaveProperty(
        'textContent',
        'src/deep/a.ts',
      );
    });

    it('shows added and removed counts for the selected file', async () => {
      listGitChangedFiles.mockResolvedValue([f('a.ts')]);
      getGitFileDiff.mockResolvedValue(patchFor('a.ts', 5, 2));
      renderOverlay();
      expect(await screen.findByText('+5')).toBeTruthy();
      expect(screen.getByText('−2')).toBeTruthy();
    });

    it('says so when a file has no renderable patch', async () => {
      listGitChangedFiles.mockResolvedValue([f('a.ts')]);
      getGitFileDiff.mockResolvedValue('');
      renderOverlay();
      expect(await screen.findByText(/no diff to show/i)).toBeTruthy();
    });

    it('reports a failed patch read', async () => {
      listGitChangedFiles.mockResolvedValue([f('a.ts')]);
      getGitFileDiff.mockRejectedValue(new Error('nope'));
      renderOverlay();
      expect(await screen.findByText(/could not read/i)).toBeTruthy();
    });
  });

  describe('expanding context', () => {
    it('re-reads the patch with more context when a gap is expanded', async () => {
      listGitChangedFiles.mockResolvedValue([f('a.ts')]);
      getGitFileDiff.mockResolvedValue(patchFor('a.ts'));
      renderOverlay();
      await screen.findByText('new0-a.ts');

      fireEvent.click(screen.getAllByRole('button', { name: /expand/i })[0]);

      await waitFor(() => {
        const contexts = getGitFileDiff.mock.calls.map((c) => c[2]);
        expect(Math.max(...contexts)).toBeGreaterThan(3);
      });
    });

    it('resets the context width when a different file is opened', async () => {
      listGitChangedFiles.mockResolvedValue([f('a.ts'), f('b.ts')]);
      getGitFileDiff.mockImplementation((_p: string, path: string) =>
        Promise.resolve(patchFor(path)),
      );
      renderOverlay();
      await screen.findByText('new0-a.ts');
      fireEvent.click(screen.getAllByRole('button', { name: /expand/i })[0]);
      await waitFor(() => { expect(getGitFileDiff.mock.calls.length).toBe(2); });

      fireEvent.click(screen.getByText('b.ts'));
      await waitFor(() => {
        expect(getGitFileDiff).toHaveBeenCalledWith('/p', 'b.ts', 3, {});
      });
    });
  });

  describe('comparing to a base branch', () => {
    const compareSelect = (): HTMLSelectElement =>
      screen.getByRole<HTMLSelectElement>('combobox', { name: /compare/i });

    it('offers no branch mode when the repo has no base branch', async () => {
      renderOverlay();
      await waitFor(() => { expect(getGitDefaultBase).toHaveBeenCalledWith('/p'); });
      expect(screen.queryByRole('combobox', { name: /compare/i })).toBeNull();
    });

    it('starts on uncommitted changes and offers the default base first', async () => {
      getGitDefaultBase.mockResolvedValue('main');
      listGitBranches.mockResolvedValue(['feat', 'main', 'release']);
      listGitChangedFiles.mockResolvedValue([f('src/a.ts')]);
      renderOverlay();
      await screen.findByRole('option', { name: 'Branch vs release' });
      expect(compareSelect().value).toBe('');
      const labels = Array.from(compareSelect().options).map((o) => o.textContent);
      expect(labels).toEqual(['Uncommitted', 'Branch vs main', 'Branch vs feat', 'Branch vs release']);
    });

    it('re-reads the list and the patch against the chosen base', async () => {
      getGitDefaultBase.mockResolvedValue('main');
      listGitBranches.mockResolvedValue(['main', 'release']);
      listGitChangedFiles.mockResolvedValue([f('src/a.ts')]);
      getGitFileDiff.mockImplementation((_p: string, path: string) =>
        Promise.resolve(patchFor(path)),
      );
      renderOverlay();
      await screen.findByRole('option', { name: 'Branch vs release' });

      fireEvent.change(compareSelect(), { target: { value: 'main' } });
      await waitFor(() => {
        expect(listGitChangedFiles).toHaveBeenCalledWith('/p', 'main');
        expect(getGitFileDiff).toHaveBeenCalledWith('/p', 'src/a.ts', 3, { base: 'main' });
      });

      fireEvent.change(compareSelect(), { target: { value: 'release' } });
      await waitFor(() => {
        expect(listGitChangedFiles).toHaveBeenCalledWith('/p', 'release');
      });
    });

    it('goes back to the working tree when Uncommitted is chosen', async () => {
      getGitDefaultBase.mockResolvedValue('main');
      listGitBranches.mockResolvedValue(['main']);
      renderOverlay();
      await screen.findByRole('option', { name: 'Branch vs main' });
      fireEvent.change(compareSelect(), { target: { value: 'main' } });
      await waitFor(() => { expect(listGitChangedFiles).toHaveBeenCalledWith('/p', 'main'); });
      listGitChangedFiles.mockClear();

      fireEvent.change(compareSelect(), { target: { value: '' } });
      await waitFor(() => { expect(listGitChangedFiles).toHaveBeenCalledWith('/p'); });
    });

    it('passes a renamed file\'s original path so its diff is not all additions', async () => {
      getGitDefaultBase.mockResolvedValue('main');
      listGitBranches.mockResolvedValue(['main']);
      listGitChangedFiles.mockResolvedValue([
        f('src/b.ts', { status: 'renamed', origPath: 'src/a.ts' }),
      ]);
      renderOverlay();
      await waitFor(() => {
        expect(getGitFileDiff).toHaveBeenCalledWith('/p', 'src/b.ts', 3, { origPath: 'src/a.ts' });
      });
    });

    it('opens on the branch comparison when nothing is uncommitted', async () => {
      getGitDefaultBase.mockResolvedValue('main');
      listGitBranches.mockResolvedValue(['main']);
      renderOverlay();
      await waitFor(() => { expect(listGitChangedFiles).toHaveBeenCalledWith('/p', 'main'); });
      expect(compareSelect().value).toBe('main');
    });

    it('stays on Uncommitted once chosen, even when it is empty', async () => {
      getGitDefaultBase.mockResolvedValue('main');
      listGitBranches.mockResolvedValue(['main']);
      renderOverlay();
      await waitFor(() => { expect(compareSelect().value).toBe('main'); });

      fireEvent.change(compareSelect(), { target: { value: '' } });
      await waitFor(() => { expect(listGitChangedFiles).toHaveBeenLastCalledWith('/p'); });
      await new Promise((r) => setTimeout(r, 20));
      expect(compareSelect().value).toBe('');
    });

    it('still offers the default base when the branch list fails', async () => {
      getGitDefaultBase.mockResolvedValue('main');
      listGitBranches.mockRejectedValue(new Error('no'));
      renderOverlay();
      expect(await screen.findByRole('option', { name: 'Branch vs main' })).toBeTruthy();
    });
  });

  describe('closing', () => {
    it('closes when the close button is pressed', async () => {
      const { onClose } = renderOverlay();
      fireEvent.click(await screen.findByRole('button', { name: /close/i }));
      expect(onClose).toHaveBeenCalled();
    });

    it('closes on Escape', async () => {
      const { onClose } = renderOverlay();
      await waitFor(() => { expect(listGitChangedFiles).toHaveBeenCalled(); });
      fireEvent.keyDown(window, { key: 'Escape' });
      expect(onClose).toHaveBeenCalled();
    });
  });

  describe('refreshing', () => {
    // Nested paths on purpose: a root-level `a.ts` renders both as a tree row and
    // as the header path.
    it('re-reads the file list when refreshToken changes', async () => {
      listGitChangedFiles.mockResolvedValue([f('src/a.ts')]);
      const { rerender, onClose } = renderOverlay({ refreshToken: '1' });
      await screen.findByText('a.ts');

      listGitChangedFiles.mockResolvedValue([f('src/a.ts'), f('src/c.ts')]);
      rerender(
        <GitDiffOverlay projectPath="/p" onClose={onClose} refreshToken="2" />,
      );
      expect(await screen.findByText('c.ts')).toBeTruthy();
    });

    it('does not re-read on an unrelated re-render', async () => {
      listGitChangedFiles.mockResolvedValue([f('src/a.ts')]);
      const { rerender, onClose } = renderOverlay({ refreshToken: '1' });
      await screen.findByText('a.ts');
      rerender(
        <GitDiffOverlay projectPath="/p" onClose={onClose} refreshToken="1" />,
      );
      await waitFor(() => {
        expect(listGitChangedFiles).toHaveBeenCalledTimes(1);
      });
    });

    it('keeps the selected file selected across a refresh', async () => {
      listGitChangedFiles.mockResolvedValue([f('a.ts'), f('b.ts')]);
      getGitFileDiff.mockImplementation((_p: string, path: string) =>
        Promise.resolve(patchFor(path)),
      );
      const { rerender, onClose } = renderOverlay({ refreshToken: '1' });
      await screen.findByText('new0-a.ts');
      fireEvent.click(screen.getByText('b.ts'));
      await screen.findByText('new0-b.ts');

      rerender(
        <GitDiffOverlay projectPath="/p" onClose={onClose} refreshToken="2" />,
      );

      expect(await screen.findByTestId('diff-header-path')).toHaveProperty(
        'textContent',
        'b.ts',
      );
    });
  });

  describe('resizing the file list', () => {
    beforeEach(() => {
      localStorage.clear();
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
        { left: 0, top: 0, right: 1400, bottom: 800, width: 1400, height: 800 } as DOMRect,
      );
    });
    afterEach(() => { vi.restoreAllMocks(); });

    const pane = (): HTMLElement => screen.getByTestId('diff-file-pane');
    const drag = (from: number, to: number): void => {
      fireEvent.mouseDown(
        screen.getByRole('separator', { name: /resize the file list/i }),
        { clientX: from },
      );
      fireEvent.mouseMove(window, { clientX: to });
      fireEvent.mouseUp(window);
    };

    it('starts at the default width', async () => {
      renderOverlay();
      await waitFor(() => { expect(listGitChangedFiles).toHaveBeenCalled(); });
      expect(pane().style.width).toBe('280px');
    });

    it('widens when its edge is dragged', async () => {
      renderOverlay();
      await waitFor(() => { expect(listGitChangedFiles).toHaveBeenCalled(); });
      drag(280, 460);
      expect(pane().style.width).toBe('460px');
    });

    it('keeps the width the next time the viewer opens', async () => {
      const first = renderOverlay();
      await waitFor(() => { expect(listGitChangedFiles).toHaveBeenCalled(); });
      drag(280, 400);
      first.unmount();
      renderOverlay();
      expect(pane().style.width).toBe('400px');
    });
  });
});
