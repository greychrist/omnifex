// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, within } from '@testing-library/react';

vi.mock('@/lib/api', () => ({
  api: {
    storageListTables: vi.fn(async () => [{ name: 'app_settings', row_count: 3 }]),
    storageReadTable: vi.fn(async () => ({ table_name: 'app_settings', columns: [], rows: [], total_rows: 0, page: 1, page_size: 25, total_pages: 0 })),
  },
}));

import { StorageTab } from '../StorageTab';

afterEach(cleanup);

describe('StorageTab', () => {
  it('shows the tables in a Database card with SQL Query and no reset action', async () => {
    render(<StorageTab />);
    const card = await screen.findByRole('region', { name: 'Database' });
    expect(within(card).getByRole('button', { name: /SQL Query/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /reset/i })).toBeNull();
  });
});
