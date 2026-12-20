// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor, within } from '@testing-library/react';

const { apiMock } = vi.hoisted(() => ({
  apiMock: {
    modelPricingList: vi.fn(),
    modelPricingShipped: vi.fn(),
    modelPricingUpsert: vi.fn(),
    modelPricingDelete: vi.fn(),
  },
}));

vi.mock('@/lib/api', () => ({ api: apiMock }));

import { ModelPricingEditor } from '../ModelPricingEditor';
import { SaveStatusProvider, SaveStatusBanner } from '../settings-panels/saveStatus';

beforeEach(() => {
  apiMock.modelPricingList.mockResolvedValue([
    { id: 1, pattern: 'opus-4-6', effectiveFrom: '1970-01-01', contextWindow: 1_000_000, updatedAt: 'now' },
  ]);
  apiMock.modelPricingShipped.mockResolvedValue([
    { pattern: 'sonnet-5', effectiveFrom: '2024-01-01', inputPerM: 2, outputPerM: 10, label: 'Sonnet 5' },
    { pattern: 'sonnet', effectiveFrom: '2024-01-01', inputPerM: 3, outputPerM: 15, contextWindow: 200_000 },
  ]);
  apiMock.modelPricingUpsert.mockResolvedValue({});
  apiMock.modelPricingDelete.mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const table = async () => {
  render(<ModelPricingEditor />);
  return screen.findByRole('table', { name: 'Model pricing' });
};
const rowOf = (pattern: string) =>
  screen.getAllByRole('rowheader').find((h) => h.querySelector('[data-pattern]')?.textContent === pattern)!.closest('tr')!;

async function openDraft() {
  fireEvent.click(await screen.findByRole('button', { name: 'Add row' }));
}

describe('ModelPricingEditor table', () => {
  it('shows your rows and every built-in row in one table, yours first', async () => {
    await table();
    const patterns = screen.getAllByRole('rowheader').map((h) => h.querySelector('[data-pattern]')?.textContent);
    expect(patterns).toEqual(['opus-4-6', 'sonnet-5', 'sonnet']);
    expect(within(rowOf('opus-4-6')).getByText('Yours')).toBeTruthy();
    expect(within(rowOf('sonnet')).getByText('Built-in')).toBeTruthy();
  });

  it('shows the context window on your rows and on built-in rows', async () => {
    await table();
    expect(within(rowOf('opus-4-6')).getByText('1M')).toBeTruthy();
    expect(within(rowOf('sonnet')).getByText('200k')).toBeTruthy();
  });

  it('dims a rate a row inherits and keeps the ones it sets at full strength', async () => {
    await table();
    const sonnet5 = rowOf('sonnet-5');
    expect(within(sonnet5).getByText('$2').dataset.inherited).toBeUndefined();
    expect(within(sonnet5).getByText('$0.20').dataset.inherited).toBe('true');
  });

  it('filters to your rows or the built-in ones', async () => {
    await table();
    fireEvent.click(screen.getByRole('button', { name: /^Yours/ }));
    expect(screen.getAllByRole('rowheader')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /^Built-in/ }));
    expect(screen.getAllByRole('rowheader')).toHaveLength(2);
    fireEvent.change(screen.getByLabelText('Filter models'), { target: { value: 'sonnet-5' } });
    expect(screen.getAllByRole('rowheader')).toHaveLength(1);
  });

  it('says what the 1970 default date means', async () => {
    await table();
    await openDraft();
    expect(screen.getByLabelText('Effective from')).toHaveProperty('value', '1970-01-01');
    expect(screen.getByText(/1970-01-01 corrects all past costs/)).toBeTruthy();
  });
});

describe('ModelPricingEditor add row', () => {
  it('opens the draft as the last row of the table', async () => {
    await table();
    await openDraft();
    const draft = screen.getByRole('row', { name: 'New pricing row' });
    expect(draft.closest('tfoot')).not.toBeNull();
    expect(within(draft).getByLabelText('Model pattern')).toBeTruthy();
  });

  it('saves a context window typed into the draft row', async () => {
    await table();
    await openDraft();
    fireEvent.change(screen.getByLabelText('Model pattern'), { target: { value: 'opus-9' } });
    fireEvent.change(screen.getByLabelText('Context window'), { target: { value: '1000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(apiMock.modelPricingUpsert).toHaveBeenCalled());
    expect(apiMock.modelPricingUpsert.mock.calls[0][0]).toMatchObject({ pattern: 'opus-9', contextWindow: 1_000_000 });
  });

  it('saves a long-prompt tier typed into the draft row', async () => {
    await table();
    await openDraft();
    fireEvent.change(screen.getByLabelText('Model pattern'), { target: { value: 'haiku-9' } });
    fireEvent.change(screen.getByLabelText('Long-prompt threshold'), { target: { value: '100000' } });
    fireEvent.change(screen.getByLabelText('Long in'), { target: { value: '0.5' } });
    fireEvent.change(screen.getByLabelText('Long out'), { target: { value: '2.5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(apiMock.modelPricingUpsert).toHaveBeenCalled());
    expect(apiMock.modelPricingUpsert.mock.calls[0][0]).toMatchObject({
      pattern: 'haiku-9', longPromptAbove: 100_000, longInputPerM: 0.5, longOutputPerM: 2.5,
    });
  });

  it('closes the draft on Cancel without saving', async () => {
    await table();
    await openDraft();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('row', { name: 'New pricing row' })).toBeNull();
    expect(apiMock.modelPricingUpsert).not.toHaveBeenCalled();
  });

  it('starts an override of a built-in row with its pattern filled in', async () => {
    await table();
    fireEvent.click(screen.getByRole('button', { name: 'Override sonnet' }));
    expect(screen.getByLabelText('Model pattern')).toHaveProperty('value', 'sonnet');
    expect(screen.getByLabelText<HTMLInputElement>('Input').value).toBe('');
  });

  it('edits your row in place, replacing it when the pattern changes', async () => {
    await table();
    fireEvent.click(screen.getByRole('button', { name: 'Edit opus-4-6' }));
    expect(screen.getByLabelText('Context window')).toHaveProperty('value', '1000000');
    fireEvent.change(screen.getByLabelText('Model pattern'), { target: { value: 'opus-4-7' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(apiMock.modelPricingDelete).toHaveBeenCalledWith(1));
    expect(apiMock.modelPricingUpsert.mock.calls[0][0]).toMatchObject({ pattern: 'opus-4-7', contextWindow: 1_000_000 });
  });

  it('removes your row', async () => {
    await table();
    fireEvent.click(screen.getByRole('button', { name: 'Remove opus-4-6' }));
    await waitFor(() => expect(apiMock.modelPricingDelete).toHaveBeenCalledWith(1));
  });
});

describe('ModelPricingEditor save feedback', () => {
  const renderWithIndicator = async () => {
    render(
      <SaveStatusProvider>
        <SaveStatusBanner />
        <ModelPricingEditor />
      </SaveStatusProvider>,
    );
    await openDraft();
    fireEvent.change(screen.getByLabelText('Model pattern'), { target: { value: 'opus-9' } });
  };

  it('reports a saved row in the save indicator', async () => {
    await renderWithIndicator();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => { expect(screen.getByRole('status').textContent).toMatch(/Saved/); });
  });

  it('reports a rejected row in the save indicator and keeps the draft', async () => {
    apiMock.modelPricingUpsert.mockRejectedValue(new Error('effectiveFrom must be YYYY-MM-DD'));
    await renderWithIndicator();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toMatch(/effectiveFrom must be YYYY-MM-DD/);
    });
    expect(screen.getByLabelText('Model pattern')).toHaveProperty('value', 'opus-9');
  });

  it('keeps a typing mistake inline and writes nothing', async () => {
    await renderWithIndicator();
    fireEvent.change(screen.getByLabelText('Context window'), { target: { value: 'lots' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Context window is not a number')).toBeTruthy();
    expect(apiMock.modelPricingUpsert).not.toHaveBeenCalled();
    expect(screen.getByRole('status').textContent).toBe('');
  });
});
