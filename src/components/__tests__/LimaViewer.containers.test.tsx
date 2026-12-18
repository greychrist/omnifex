// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor, within } from '@testing-library/react';

const api = vi.hoisted(() => ({
  limaCheckInstalled: vi.fn(),
  limaListVms: vi.fn(),
  limaListContainers: vi.fn(),
  limaContainerStats: vi.fn(async () => []),
  limaVmStats: vi.fn(async () => null),
  onLimaStats: vi.fn(() => () => {}),
}));
vi.mock('@/lib/api', () => ({ api }));

import { LimaViewer } from '../LimaViewer';

beforeEach(() => {
  api.limaCheckInstalled.mockReset().mockResolvedValue({ installed: true });
  api.limaListVms.mockReset().mockResolvedValue([
    { name: 'default', status: 'Running', arch: 'aarch64', cpus: 4, memoryBytes: 1, diskBytes: 1, dir: '/x' },
  ]);
  api.limaListContainers.mockReset().mockResolvedValue([
    { id: 'c1', name: 'pituitive-proxy', image: 'pituitive-proxy:dev', state: 'running', status: 'Up 14 hours', ports: '0.0.0.0:4000->80/tcp' },
  ]);
  (window as unknown as { electronAPI: unknown }).electronAPI = { onEvent: vi.fn(() => () => {}) };
});
afterEach(cleanup);

describe('LimaViewer container tiles', () => {
  it('puts the start/stop controls in the header beside the container name', async () => {
    render(<LimaViewer isActive />);
    const name = await screen.findByText('pituitive-proxy');
    const header = name.closest('header');
    expect(header).not.toBeNull();
    expect(within(header!).getByTitle('Stop pituitive-proxy')).toBeTruthy();
    expect(within(header!).getByTitle('Already running')).toBeTruthy();
  });

  it('labels image, status and ports', async () => {
    render(<LimaViewer isActive />);
    const tile = (await screen.findByText('pituitive-proxy')).closest('li')!;
    await waitFor(() => expect(within(tile).getByText('pituitive-proxy:dev')).toBeTruthy());
    expect(within(tile).getByText('Up 14 hours')).toBeTruthy();
    for (const label of ['Image', 'Status', 'Ports']) expect(within(tile).getByText(label)).toBeTruthy();
  });

  it('lists each published port on its own row, host port first, and the exposed-only ports apart', async () => {
    api.limaListContainers.mockResolvedValue([
      {
        id: 'c2', name: 'k3d-mango-dev-serverlb', image: 'ghcr.io/k3d-io/k3d-proxy:5.9.0', state: 'running', status: 'Up 5 hours',
        ports: '80/tcp, 127.0.0.1:8443->443/tcp, 0.0.0.0:4000->80/tcp, [::]:4000->80/tcp, 127.0.0.1:5353->53/udp',
      },
    ]);
    render(<LimaViewer isActive />);
    const tile = (await screen.findByText('k3d-mango-dev-serverlb')).closest('li')!;
    const rows = await within(tile).findAllByTestId('published-port');
    expect(rows.map((r) => r.textContent)).toEqual([
      '4000→80all interfaces',
      '5353→53udp',
      '8443→443',
    ]);
    expect(within(tile).getByTestId('exposed-ports').textContent).toBe('80 not published');
  });

  it('shows a dash when the container has no ports', async () => {
    api.limaListContainers.mockResolvedValue([
      { id: 'c3', name: 'quiet', image: 'x', state: 'running', status: 'Up', ports: '' },
    ]);
    render(<LimaViewer isActive />);
    const tile = (await screen.findByText('quiet')).closest('li')!;
    await waitFor(() => expect(within(tile).getAllByText('—').length).toBeGreaterThan(0));
    expect(within(tile).queryByTestId('published-port')).toBeNull();
  });

  it('lets each tile keep its own height, so opening one does not stretch its row', async () => {
    render(<LimaViewer isActive />);
    const list = (await screen.findByText('pituitive-proxy')).closest('ul')!;
    expect(list.className.split(/\s+/)).toContain('items-start');
  });
});
