// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor, fireEvent } from '@testing-library/react';
import type { LimaIssue } from '@/lib/api';

const api = vi.hoisted(() => ({ limaVmStats: vi.fn(), onLimaStats: vi.fn(() => () => {}) }));
vi.mock('@/lib/api', () => ({ api }));

import { LimaTitlebarButton } from '../LimaTitlebarButton';

const issue = (severity: LimaIssue['severity'], message: string): LimaIssue => ({ vm: 'v', kind: 'cpu', severity, message });
const withIssues = (issues: LimaIssue[]) =>
  api.limaVmStats.mockResolvedValue({ sampledAt: 1, hostMemoryBytes: 1, vms: [], issues });

beforeEach(() => { api.limaVmStats.mockReset(); });
afterEach(cleanup);

describe('LimaTitlebarButton', () => {
  it('shows no badge without issues', async () => {
    withIssues([]);
    render(<LimaTitlebarButton onClick={() => {}} />);
    await waitFor(() => expect(api.limaVmStats).toHaveBeenCalled());
    expect(screen.queryByTestId('lima-issue-badge')).toBeNull();
    expect(screen.getByRole('button').getAttribute('title')).toBe('Lima');
  });

  it('counts issues, amber for warnings, and lists them in the title', async () => {
    withIssues([issue('warning', 'a is busy'), issue('warning', 'b is full')]);
    render(<LimaTitlebarButton onClick={() => {}} />);
    const badge = await screen.findByTestId('lima-issue-badge');
    expect(badge.textContent).toBe('2');
    expect(badge.className).toContain('bg-amber-500');
    expect(screen.getByRole('button').getAttribute('title')).toBe('Lima\na is busy\nb is full');
  });

  it('turns red when any issue is critical', async () => {
    withIssues([issue('warning', 'a'), issue('critical', 'b')]);
    render(<LimaTitlebarButton onClick={() => {}} />);
    expect((await screen.findByTestId('lima-issue-badge')).className).toContain('bg-red-500');
  });

  it('opens Lima on click', () => {
    withIssues([]);
    const onClick = vi.fn();
    render(<LimaTitlebarButton onClick={onClick} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalled();
  });
});
