// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/react';

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return {
    ...actual,
    api: {
      getSetting: vi.fn(async () => null),
      saveSetting: vi.fn(async () => {}),
      logWriteBatch: vi.fn(async () => {}),
      getClaudeBinaryPath: vi.fn(async () => '/usr/local/bin/claude'),
      setClaudeBinaryPath: vi.fn(async () => {}),
      previewNotificationSound: vi.fn(async () => {}),
    },
  };
});

vi.mock('@/components/ClaudeVersionSelector', () => ({
  ClaudeVersionSelector: ({ onSelect, autoSelect }: { onSelect: (i: { path: string }) => void; autoSelect?: boolean }) => (
    <button
      type="button"
      data-auto-select={String(autoSelect ?? true)}
      onClick={() => onSelect({ path: '/opt/homebrew/bin/claude' })}
    >
      pick installation
    </button>
  ),
}));

import { api, CLI_AUTO_UPDATE_SETTING_KEY } from '@/lib/api';
import { GeneralSettings } from '../GeneralSettings';
import { MOD_NOTIFICATIONS_SETTING_KEY } from '@/lib/notificationSounds';
import { SaveStatusProvider, SaveStatusBanner } from '../saveStatus';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { AppFontProvider } from '@/contexts/AppFontContext';
import { AutoScrollProvider } from '@/contexts/AutoScrollContext';
import { SessionGaugesProvider } from '@/contexts/SessionGaugesContext';
import { MessageRenderingProvider } from '@/contexts/MessageRenderingContext';

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.getSetting).mockResolvedValue(null);
  vi.mocked(api.saveSetting).mockResolvedValue();
});
afterEach(cleanup);

async function renderGeneral() {
  render(
    <ThemeProvider>
      <AppFontProvider>
        <AutoScrollProvider>
          <SessionGaugesProvider>
            <MessageRenderingProvider>
              <SaveStatusProvider>
                <SaveStatusBanner />
                <GeneralSettings />
              </SaveStatusProvider>
            </MessageRenderingProvider>
          </SessionGaugesProvider>
        </AutoScrollProvider>
      </AppFontProvider>
    </ThemeProvider>,
  );
  await screen.findByText('pick installation');
  // Let the providers' first loads settle before counting writes.
  await new Promise((r) => setTimeout(r, 0));
  vi.mocked(api.saveSetting).mockClear();
}

const status = () => screen.getByRole('status');

describe('GeneralSettings saving', () => {
  it('does not let the installation selector pick on the user\'s behalf', async () => {
    await renderGeneral();
    expect(screen.getByText('pick installation').getAttribute('data-auto-select')).toBe('false');
    expect(api.setClaudeBinaryPath).not.toHaveBeenCalled();
  });

  it('saves a picked Claude installation at once', async () => {
    await renderGeneral();
    fireEvent.click(screen.getByText('pick installation'));
    await waitFor(() => {
      expect(api.setClaudeBinaryPath).toHaveBeenCalledWith('/opt/homebrew/bin/claude');
    });
    await waitFor(() => { expect(status().textContent).toMatch(/Saved/); });
    expect(screen.queryByText(/when you save settings/i)).toBeNull();
  });

  it('shows a failed installation save in the indicator', async () => {
    vi.mocked(api.setClaudeBinaryPath).mockRejectedValueOnce(new Error('not executable'));
    await renderGeneral();
    fireEvent.click(screen.getByText('pick installation'));
    await waitFor(() => { expect(status().textContent).toMatch(/not executable/); });
  });

  it('shows a failed switch save in the indicator', async () => {
    await renderGeneral();
    vi.mocked(api.saveSetting).mockRejectedValue(new Error('database is locked'));
    fireEvent.click(screen.getByRole('switch', { name: /Auto-update Claude Code on launch/ }));
    await waitFor(() => {
      expect(api.saveSetting).toHaveBeenCalledWith(CLI_AUTO_UPDATE_SETTING_KEY, 'true');
    });
    await waitFor(() => { expect(status().textContent).toMatch(/Couldn.t save: database is locked/); });
  });

  it('turns notifications from mods off and back on', async () => {
    await renderGeneral();
    const toggle = screen.getByRole('switch', { name: /Notifications from mods/ });
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(toggle);
    await waitFor(() => { expect(api.saveSetting).toHaveBeenCalledWith(MOD_NOTIFICATIONS_SETTING_KEY, 'false'); });
    fireEvent.click(toggle);
    await waitFor(() => { expect(api.saveSetting).toHaveBeenCalledWith(MOD_NOTIFICATIONS_SETTING_KEY, 'true'); });
  });

  it('shows notifications from mods as off when saved off', async () => {
    vi.mocked(api.getSetting).mockImplementation(async (k: string) => (k === MOD_NOTIFICATIONS_SETTING_KEY ? 'false' : null));
    await renderGeneral();
    await waitFor(() => {
      expect(screen.getByRole('switch', { name: /Notifications from mods/ }).getAttribute('aria-checked')).toBe('false');
    });
  });

  it('reports a context-setter failure too, which used to be swallowed', async () => {
    await renderGeneral();
    vi.mocked(api.saveSetting).mockRejectedValue(new Error('database is locked'));
    fireEvent.click(screen.getByRole('switch', { name: /Prompt cache countdown/i }));
    await waitFor(() => { expect(status().textContent).toMatch(/database is locked/); });
  });

  it('does not save a typed field that was left unchanged', async () => {
    await renderGeneral();
    const field = screen.getByLabelText('Auto-scroll');
    fireEvent.focus(field);
    fireEvent.blur(field);
    await new Promise((r) => setTimeout(r, 0));
    expect(api.saveSetting).not.toHaveBeenCalled();
    expect(status().textContent).toBe('');
  });

  it('saves a changed typed field on blur', async () => {
    await renderGeneral();
    const field = screen.getByLabelText('Auto-scroll');
    fireEvent.change(field, { target: { value: '600' } });
    fireEvent.blur(field);
    await waitFor(() => { expect(api.saveSetting).toHaveBeenCalledWith('autoscroll_follow_px', '600'); });
    await waitFor(() => { expect(status().textContent).toMatch(/Saved/); });
  });

  it('sets the default chat view under Appearance, saving it at once', async () => {
    await renderGeneral();
    const group = screen.getByRole('radiogroup', { name: 'Default chat view' });
    const radios = Array.from(group.querySelectorAll('[role="radio"]'));
    expect(radios.map((r) => r.textContent?.trim())).toEqual(['Standard', 'Expanded']);
    fireEvent.click(radios[1]);
    await waitFor(() => {
      expect(vi.mocked(api.saveSetting).mock.calls.some(([key, value]) =>
        key === 'message_rendering_config_v6' && String(value).includes('"defaultViewMode":"expanded"'))).toBe(true);
    });
    await waitFor(() => { expect(status().textContent).toMatch(/Saved/); });
  });

  it('lays the settings out as titled cards', async () => {
    await renderGeneral();
    const titles = screen.getAllByRole('region').map((r) => r.querySelector('h3')?.textContent);
    expect(titles).toEqual([
      'Appearance', 'Tabs', 'Tab status indicators',
      'Chat', 'Notifications', 'Context & cache', 'Claude Code',
    ]);
  });

  it('puts the context warning switch on the Context budget row and disables its sub-settings when off', async () => {
    await renderGeneral();
    const row = screen.getByRole('group', { name: 'Context budget' });
    const toggle = within(row).getByRole('switch', { name: 'Warn when context fills up' });
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(screen.getByLabelText<HTMLInputElement>('Compact at').disabled).toBe(false);
    fireEvent.click(toggle);
    await waitFor(() => { expect(screen.getByLabelText<HTMLInputElement>('Compact at').disabled).toBe(true); });
    expect(screen.getByLabelText<HTMLInputElement>('Flag above').disabled).toBe(false);
  });

  it('keeps the computed budget caption under the threshold', async () => {
    await renderGeneral();
    expect(screen.getByText(/1M session: amber at .+, compact at .+ · 200k session: amber at/)).toBeTruthy();
  });
  it('saves each switch and segmented control at once', async () => {
    await renderGeneral();
    fireEvent.click(screen.getByRole('switch', { name: /welcome intro/i }));
    await waitFor(() => { expect(api.saveSetting).toHaveBeenCalledWith('startup_intro_enabled', 'false'); });

    const remember = screen.getByRole('switch', { name: /Remember open tabs/i });
    const before = remember.getAttribute('aria-checked');
    fireEvent.click(remember);
    await waitFor(() => { expect(remember.getAttribute('aria-checked')).not.toBe(before); });

    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Tab strip' })).getByRole('radio', { name: 'Compact' }));
    await waitFor(() => {
      expect(vi.mocked(api.saveSetting).mock.calls.some(([, v]) => String(v).includes('"density":"compact"'))).toBe(true);
    });

    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Theme' })).getByRole('radio', { name: 'Light' }));
    await waitFor(() => {
      expect(within(screen.getByRole('radiogroup', { name: 'Theme' })).getByRole('radio', { name: 'Light' }).getAttribute('aria-checked')).toBe('true');
    });

    const growth = screen.getByRole('switch', { name: /Track per-turn context growth/i });
    const was = growth.getAttribute('aria-checked');
    fireEvent.click(growth);
    await waitFor(() => { expect(growth.getAttribute('aria-checked')).not.toBe(was); });
  });

  it('plays the chosen sound from its row', async () => {
    await renderGeneral();
    fireEvent.click(screen.getByRole('button', { name: 'Play success' }));
    await waitFor(() => { expect(api.previewNotificationSound).toHaveBeenCalled(); });
  });

  it('commits a typed field on Enter', async () => {
    await renderGeneral();
    const field = screen.getByLabelText<HTMLInputElement>('Auto-scroll');
    field.focus();
    fireEvent.change(field, { target: { value: '450' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    await waitFor(() => { expect(api.saveSetting).toHaveBeenCalledWith('autoscroll_follow_px', '450'); });
  });

  it('leaves the developer-only OmniFex checkout to the Developer tab', async () => {
    await renderGeneral();
    expect(screen.queryByLabelText('OmniFex checkout')).toBeNull();
  });
});

describe('GeneralSettings token counts', () => {
  it('shows token thresholds with thousands separators', async () => {
    await renderGeneral();
    expect(screen.getByLabelText<HTMLInputElement>('Flag above').value).toMatch(/^\d{1,3}(,\d{3})+$/);
    expect(screen.getByLabelText<HTMLInputElement>('Compact at').value).toMatch(/^\d{1,3}(,\d{3})+$/);
  });

  it('accepts shorthand like 250k and saves the number it means', async () => {
    await renderGeneral();
    const field = screen.getByLabelText<HTMLInputElement>('Flag above');
    fireEvent.change(field, { target: { value: '250k' } });
    fireEvent.blur(field);
    await waitFor(() => {
      expect(vi.mocked(api.saveSetting).mock.calls.some(([, v]) => String(v).includes('250000'))).toBe(true);
    });
    await waitFor(() => { expect(field.value).toBe('250,000'); });
  });
});
