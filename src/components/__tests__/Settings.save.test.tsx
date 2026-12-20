// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';

vi.mock('@/lib/api', () => ({ api: {} }));
vi.mock('@/lib/settingsInitialTab', () => ({
  readInitialSettingsTab: () => 'proxy',
  clearInitialSettingsTab: () => {},
}));
vi.mock('@/components/AccountSettings', () => ({ AccountSettings: () => null }));
vi.mock('@/components/ModelPricingEditor', () => ({ ModelPricingEditor: () => null }));
vi.mock('../StorageTab', () => ({ StorageTab: () => null }));
vi.mock('../LogTab', () => ({ LogTab: () => null }));
vi.mock('../settings-panels/SystemPromptSettings', () => ({ SystemPromptSettings: () => null }));
vi.mock('../settings-panels/OmniFexCheckoutSetting', () => ({ OmniFexCheckoutSetting: () => null }));
vi.mock('../settings-panels', async () => {
  const { useSaveStatus } = await import('../settings-panels/saveStatus');
  const ProxySettingsPanel = () => {
    const { track } = useSaveStatus();
    return (
      <button type="button" onClick={() => { void track(Promise.reject(new Error('proxy refused'))); }}>
        change proxy
      </button>
    );
  };
  return {
    GeneralSettings: () => null,
    AppearanceSettings: () => null,
    RateLimitsSettings: () => null,
    ProxySettingsPanel,
  };
});

import { Settings } from '../Settings';

afterEach(cleanup);

describe('Settings shell', () => {
  it('has no Save button', () => {
    render(<Settings onBack={() => {}} />);
    expect(screen.queryByRole('button', { name: /save/i })).toBeNull();
  });

  it("reports a panel's save in the header indicator", async () => {
    render(<Settings onBack={() => {}} />);
    fireEvent.click(screen.getByText('change proxy'));
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toMatch(/Couldn.t save: proxy refused/);
    });
  });
});

describe('Settings tabs', () => {
  it('puts everyday tabs first and the developer tools after an Advanced divider', () => {
    render(<Settings onBack={() => {}} />);
    const names = screen.getAllByRole('tab').map((t) => t.textContent);
    expect(names).toEqual([
      'General', 'Chat appearance', 'Accounts', 'System Prompts', 'Rate Limits', 'Pricing', 'Proxy',
      'Developer', 'Log',
    ]);
    const advanced = screen.getByText('Advanced');
    const storage = screen.getByRole('tab', { name: 'Developer' });
    expect(advanced.compareDocumentPosition(storage) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(advanced.compareDocumentPosition(screen.getByRole('tab', { name: 'Proxy' })) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
  });

  it('gives every tab an icon and rings the selected one', () => {
    render(<Settings onBack={() => {}} />);
    for (const tab of screen.getAllByRole('tab')) {
      expect(tab.querySelector('svg')).not.toBeNull();
    }
    expect(screen.getByRole('tab', { name: 'Proxy' }).style.boxShadow).toContain('inset');
  });

  it('labels the Advanced group above the strip, not as a tab-sized item inside it', () => {
    render(<Settings onBack={() => {}} />);
    const advanced = screen.getByText('Advanced');
    expect(advanced.closest('[role="tab"]')).toBeNull();
    expect(advanced.className).toMatch(/absolute/);
    expect(advanced.className).toMatch(/bottom-full/);
  });

  it('leaves room inside the scroller for the cards\' drop shadow, which it would otherwise clip', () => {
    render(<Settings onBack={() => {}} />);
    const scroller = screen.getByTestId('settings-scroller');
    expect(scroller.className).toMatch(/overflow-y-auto/);
    expect(scroller.className).toMatch(/(^|\s)px-2(\s|$)/);
    expect(scroller.className).toMatch(/(^|\s)-mx-2(\s|$)/);
  });
});
