// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react';

const api = vi.hoisted(() => ({
  limaCheckInstalled: vi.fn(),
  limaListVms: vi.fn(),
  limaListContainers: vi.fn(),
  limaContainerStats: vi.fn(async () => []),
  limaVmStats: vi.fn(async () => null),
  onLimaStats: vi.fn(() => () => {}),
  limaInspectContainer: vi.fn(),
}));
vi.mock('@/lib/api', () => ({ api }));
const { openExternal } = vi.hoisted(() => ({ openExternal: vi.fn(async () => {}) }));
vi.mock('@/lib/platform', () => ({ platform: { openExternal } }));

import { LimaViewer } from '../LimaViewer';

const RUNNING = {
  running: true,
  about: { description: "Little helper to run CNCF's k3s in Docker", source: 'https://github.com/k3d-io/k3d', license: 'MIT', version: '5' },
  platform: 'linux/arm64',
  built: '2026-06-02T14:31:44.980860739Z',
  starts: 'nginx-proxy',
  os: 'Alpine Linux 3.22.2',
  osUnavailable: null,
  processes: [
    { name: 'nginx', count: 6, args: 'master process nginx -g daemon off;', command: 'nginx: master process nginx -g daemon off;' },
    { name: 'confd', count: 1, args: '-watch', command: 'confd -watch' },
  ],
};

beforeEach(() => {
  api.limaCheckInstalled.mockReset().mockResolvedValue({ installed: true });
  api.limaListVms.mockReset().mockResolvedValue([
    { name: 'k3d', status: 'Running', arch: 'aarch64', cpus: 4, memoryBytes: 1, diskBytes: 1, dir: '/x' },
  ]);
  api.limaListContainers.mockReset().mockResolvedValue([
    { id: 'lb', name: 'k3d-mango-dev-serverlb', image: 'ghcr.io/k3d-io/k3d-proxy:5.9.0', state: 'running', status: 'Up 5 hours', ports: '' },
  ]);
  api.limaInspectContainer.mockReset().mockResolvedValue(RUNNING);
  openExternal.mockClear();
  (window as unknown as { electronAPI: unknown }).electronAPI = { onEvent: vi.fn(() => () => {}) };
});
afterEach(cleanup);

async function tile() {
  render(<LimaViewer isActive />);
  return (await screen.findByText('k3d-mango-dev-serverlb')).closest('li')!;
}

describe("LimaViewer — what's inside", () => {
  it('stays collapsed and asks nothing until opened', async () => {
    const t = await tile();
    const toggle = within(t).getByRole('button', { name: "What's inside" });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(api.limaInspectContainer).not.toHaveBeenCalled();
  });

  it('fetches once on expand and shows about, OS, build date, start command and grouped processes', async () => {
    const t = await tile();
    fireEvent.click(within(t).getByRole('button', { name: "What's inside" }));
    expect(await within(t).findByText("Little helper to run CNCF's k3s in Docker")).toBeTruthy();
    expect(api.limaInspectContainer).toHaveBeenCalledTimes(1);
    expect(api.limaInspectContainer).toHaveBeenCalledWith('k3d', 'lb');
    expect(within(t).getByText('Alpine Linux 3.22.2')).toBeTruthy();
    expect(within(t).getByText('2026-06-02')).toBeTruthy();
    expect(within(t).getByText('nginx-proxy')).toBeTruthy();
    expect(within(t).getByText('×6')).toBeTruthy();
    expect(within(t).getByTitle('nginx: master process nginx -g daemon off;')).toBeTruthy();
  });

  it('opens the source link in the browser', async () => {
    const t = await tile();
    fireEvent.click(within(t).getByRole('button', { name: "What's inside" }));
    fireEvent.click(await within(t).findByText(/github\.com\/k3d-io\/k3d/));
    expect(openExternal).toHaveBeenCalledWith('https://github.com/k3d-io/k3d');
  });

  it('refreshes on request', async () => {
    const t = await tile();
    fireEvent.click(within(t).getByRole('button', { name: "What's inside" }));
    await within(t).findByText('Alpine Linux 3.22.2');
    fireEvent.click(within(t).getByRole('button', { name: "Refresh what's inside" }));
    await vi.waitFor(() => expect(api.limaInspectContainer).toHaveBeenCalledTimes(2));
  });

  it('says why each missing piece is missing', async () => {
    api.limaInspectContainer.mockResolvedValue({
      ...RUNNING,
      about: { description: null, source: null, license: null, version: null },
      os: null,
      osUnavailable: 'unreadable',
      processes: null,
    });
    const t = await tile();
    fireEvent.click(within(t).getByRole('button', { name: "What's inside" }));
    expect(await within(t).findByText('— no description in image')).toBeTruthy();
    expect(within(t).getByText('— unknown (image has no /etc/os-release reader)')).toBeTruthy();
    expect(within(t).getByText('— could not list processes')).toBeTruthy();
  });

  it('shows a stopped container its image facts and no refresh', async () => {
    api.limaInspectContainer.mockResolvedValue({ ...RUNNING, running: false, os: null, osUnavailable: 'not-running', processes: null });
    const t = await tile();
    fireEvent.click(within(t).getByRole('button', { name: "What's inside" }));
    expect(await within(t).findByText('— start the container to read it')).toBeTruthy();
    expect(within(t).getByText('— not running')).toBeTruthy();
    expect(within(t).queryByRole('button', { name: "Refresh what's inside" })).toBeNull();
  });

  it('shows the error when inspection fails', async () => {
    api.limaInspectContainer.mockRejectedValue(new Error('No such object: lb'));
    const t = await tile();
    fireEvent.click(within(t).getByRole('button', { name: "What's inside" }));
    expect(await within(t).findByText(/No such object: lb/)).toBeTruthy();
  });
});
