// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { FloatingPromptInput } from '../FloatingPromptInput';
import { api, type FileEntry } from '@/lib/api';

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return {
    ...actual,
    api: {
      ...actual.api,
      listSupportedModels: vi.fn(async () => []),
      sessionPromptDraftActivity: vi.fn(async () => undefined),
      listDirectoryContents: vi.fn(),
      searchFiles: vi.fn(),
      sessionSupportedAgents: vi.fn(),
    },
  };
});

// Its own folder per test: the picker caches listings by path at module level.
let root = '';
let n = 0;
const file = (name: string): FileEntry => ({ name, path: `${root}/${name}`, is_directory: false, size: 1, extension: 'md' });

beforeEach(() => {
  root = `/repo${++n}`;
  Element.prototype.scrollIntoView = vi.fn();
  vi.mocked(api.listDirectoryContents).mockResolvedValue([file('README.md')]);
  vi.mocked(api.searchFiles).mockResolvedValue([]);
  vi.mocked(api.sessionSupportedAgents).mockResolvedValue([
    { name: 'Explore', description: 'Read-only search agent' },
    { name: 'feature-dev:code-reviewer', description: 'Reviews code' },
  ]);
});
afterEach(() => { cleanup(); });

function type(text: string): HTMLTextAreaElement {
  const box = screen.getByPlaceholderText<HTMLTextAreaElement>(/Message Claude/);
  for (let i = box.value.length + 1; i <= text.length; i++) fireEvent.change(box, { target: { value: text.slice(0, i) } });
  return box;
}
const mount = () => render(<FloatingPromptInput onSend={vi.fn()} projectPath={root} tabId="t1" />);

describe('@ picker — agents', () => {
  it('lists the session\'s agents for @agent- and inserts the mention on Enter', async () => {
    mount();
    const box = type('ask @agent-');
    await screen.findByText('Explore');
    expect(screen.getByText('Reviews code')).toBeTruthy();
    expect(api.sessionSupportedAgents).toHaveBeenCalledWith('t1');
    fireEvent.keyDown(window, { key: 'ArrowDown' });
    fireEvent.keyDown(window, { key: 'Enter' });
    await waitFor(() => { expect(box.value).toBe('ask @agent-feature-dev:code-reviewer '); });
  });

  it('inserts the clicked agent from a plain name', async () => {
    mount();
    const box = type('@Expl');
    fireEvent.click(await screen.findByText('Explore'));
    expect(box.value).toBe('@agent-Explore ');
  });

  it('keeps Enter on the first file when a plain query matches both', async () => {
    vi.mocked(api.searchFiles).mockResolvedValue([file('Explorer.md')]);
    mount();
    const box = type('@Expl');
    await screen.findByText('Explore');
    await waitFor(() => { expect(screen.getAllByText('Explorer.md').length).toBeGreaterThan(0); });
    fireEvent.keyDown(window, { key: 'Enter' });
    await waitFor(() => { expect(box.value).toBe('@Explorer.md '); });
  });

  it('reaches the agent above the files with ArrowUp', async () => {
    vi.mocked(api.searchFiles).mockResolvedValue([file('Explorer.md')]);
    mount();
    const box = type('@Expl');
    await screen.findByText('Explore');
    await waitFor(() => { expect(screen.getAllByText('Explorer.md').length).toBeGreaterThan(0); });
    fireEvent.keyDown(window, { key: 'ArrowUp' });
    fireEvent.keyDown(window, { key: 'Enter' });
    await waitFor(() => { expect(box.value).toBe('@agent-Explore '); });
  });

  it('picks nothing while the file search is still out, then the agent once no file matched', async () => {
    let answer: (r: FileEntry[]) => void = () => {};
    vi.mocked(api.searchFiles).mockReturnValue(new Promise((r) => { answer = r; }));
    mount();
    const box = type('@Expl');
    await screen.findByText('Explore');
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(box.value).toBe('@Expl');
    await waitFor(() => { expect(api.searchFiles).toHaveBeenCalledWith(root, 'Expl'); });
    answer([]);
    await waitFor(() => {
      fireEvent.keyDown(window, { key: 'Enter' });
      expect(box.value).toBe('@agent-Explore ');
    });
  });

  it('leaves a bare @ as the folder listing, with a hint', async () => {
    mount();
    const box = type('@');
    await screen.findByText('README.md');
    await screen.findByText(/agent- lists agents/);
    expect(screen.queryByText('Explore')).toBeNull();
    fireEvent.keyDown(window, { key: 'Enter' });
    await waitFor(() => { expect(box.value).toBe('@README.md '); });
  });

  it('still lists files, with no hint, when the session has no agents', async () => {
    vi.mocked(api.sessionSupportedAgents).mockRejectedValue(new Error('no session'));
    mount();
    type('@');
    await screen.findByText('README.md');
    expect(screen.queryByText(/lists agents/)).toBeNull();
  });
});
