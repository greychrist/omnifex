// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/react';

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, api: { getSetting: vi.fn(async () => '/saved/omnifex'), saveSetting: vi.fn(async () => {}) } };
});

import { api, CLI_REVIEW_REPO_DIR_SETTING_KEY } from '@/lib/api';
import { OmniFexCheckoutSetting } from '../OmniFexCheckoutSetting';
import { SaveStatusProvider } from '../saveStatus';

beforeEach(() => { vi.clearAllMocks(); });
afterEach(cleanup);

const renderIt = () => render(<SaveStatusProvider><OmniFexCheckoutSetting /></SaveStatusProvider>);

describe('OmniFexCheckoutSetting', () => {
  it('loads the saved checkout into a Changelog review card', async () => {
    renderIt();
    const card = screen.getByRole('region', { name: 'Changelog review' });
    await waitFor(() => { expect(within(card).getByLabelText<HTMLInputElement>('OmniFex checkout').value).toBe('/saved/omnifex'); });
  });

  it('saves the trimmed checkout when the field is left, and not when unchanged', async () => {
    renderIt();
    const field = screen.getByLabelText<HTMLInputElement>('OmniFex checkout');
    await waitFor(() => { expect(field.value).toBe('/saved/omnifex'); });
    fireEvent.blur(field);
    expect(api.saveSetting).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: '  /Users/me/omnifex  ' } });
    fireEvent.blur(field);
    await waitFor(() => { expect(api.saveSetting).toHaveBeenCalledWith(CLI_REVIEW_REPO_DIR_SETTING_KEY, '/Users/me/omnifex'); });
  });
});
