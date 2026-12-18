// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor, within } from '@testing-library/react';
import type { LimaStatsSnapshot } from '@/lib/api';

const GiB = 1024 ** 3;
const api = vi.hoisted(() => ({
  limaCheckInstalled: vi.fn(),
  limaListVms: vi.fn(),
  limaListContainers: vi.fn(),
  limaContainerStats: vi.fn(),
  limaVmStats: vi.fn(),
  onLimaStats: vi.fn(() => () => {}),
}));
vi.mock('@/lib/api', () => ({ api }));

import { LimaViewer } from '../LimaViewer';

const SNAP: LimaStatsSnapshot = {
  sampledAt: 1,
  hostMemoryBytes: 128 * GiB,
  vms: [{
    name: 'errProof',
    hostPid: 38017,
    hostFootprintBytes: 38 * GiB,
    cpuPercent: 88.3,
    cpuAvgPercent: 41.6,
    guest: { totalBytes: 47 * GiB, usedBytes: 1.6 * GiB, cacheBytes: 33 * GiB, freeBytes: 12 * GiB },
  }],
  issues: [{ vm: 'errProof', kind: 'host-memory', severity: 'warning', message: "errProof holds 38 GiB of the Mac's 128 GiB; its programs use 1.6 GiB" }],
};

beforeEach(() => {
  api.limaCheckInstalled.mockReset().mockResolvedValue({ installed: true });
  api.limaListVms.mockReset().mockResolvedValue([
    { name: 'errProof', status: 'Running', arch: 'aarch64', cpus: 8, memoryBytes: 48 * GiB, diskBytes: 1, dir: '/x' },
    { name: 'win', status: 'Stopped', arch: 'aarch64', cpus: 8, memoryBytes: 48 * GiB, diskBytes: 1, dir: '/y' },
  ]);
  api.limaListContainers.mockReset().mockResolvedValue([
    { id: '90196c76fa5f3bbd', name: 'encompass_mysql', image: 'mysql:8', state: 'running', status: 'Up', ports: '' },
    { id: 'aaaaaaaaaaaa', name: 'stopped_one', image: 'x', state: 'exited', status: 'Exited', ports: '' },
  ]);
  api.limaContainerStats.mockReset().mockResolvedValue([
    { id: '90196c76fa5f', name: 'encompass_mysql', cpuPercent: 0.54, memUsedBytes: 830 * 1024 ** 2, memLimitBytes: 47 * GiB, memPercent: 1.73, cacheBytes: 31.1 * GiB },
  ]);
  api.limaVmStats.mockReset().mockResolvedValue(SNAP);
  (window as unknown as { electronAPI: unknown }).electronAPI = { onEvent: vi.fn(() => () => {}) };
});
afterEach(cleanup);

const card = async (name: string) => (await screen.findAllByText(name))[0].closest('[data-testid="lima-vm-card"]') as HTMLElement;

describe('LimaViewer VM stats', () => {
  it('shows what the VM holds on the Mac, what the guest uses, and its CPU', async () => {
    render(<LimaViewer isActive />);
    const c = await card('errProof');
    await waitFor(() => expect(within(c).getByTestId('lima-vm-stats')).toBeTruthy());
    const stats = within(c).getByTestId('lima-vm-stats');
    expect(stats.textContent).toContain('38 GiB');
    expect(stats.textContent).toContain('30% of Mac');
    expect(stats.textContent).toContain('1.6 GiB used');
    expect(stats.textContent).toContain('33 GiB cache');
    expect(stats.textContent).toContain('88%');
    expect(stats.textContent).toContain('10-min avg 42%');
  });

  it('keeps each stats label on one line', async () => {
    render(<LimaViewer isActive />);
    const stats = await within(await card('errProof')).findByTestId('lima-vm-stats');
    const label = within(stats).getByText('On Mac').closest('[title]') as HTMLElement;
    expect(label.className).toContain('whitespace-nowrap');
  });

  it('lists the VM’s issues on its card', async () => {
    render(<LimaViewer isActive />);
    const c = await card('errProof');
    expect(await within(c).findByText(/holds 38 GiB of the Mac/)).toBeTruthy();
  });

  it('shows no stats on a stopped VM', async () => {
    render(<LimaViewer isActive />);
    const c = await card('win');
    await within(await card('errProof')).findByTestId('lima-vm-stats');
    expect(within(c).queryByTestId('lima-vm-stats')).toBeNull();
  });

  it('shows memory and CPU on each running container, matched by short id', async () => {
    render(<LimaViewer isActive />);
    const tile = (await screen.findByText('encompass_mysql')).closest('li')!;
    await waitFor(() => expect(within(tile).getByTestId('container-stats').textContent).toBe('830 MiB · 31 GiB cache · CPU 0.5%'));
    const stopped = (await screen.findByText('stopped_one')).closest('li')!;
    expect(within(stopped).queryByTestId('container-stats')).toBeNull();
  });
});
