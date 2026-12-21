// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, cleanup, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { SessionControlPickers } from '@/components/SessionControlPickers';
import { ACCOUNT_DEFAULT_MARK } from '@/lib/modelCatalog';

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, api: { ...actual.api, listSupportedModels: vi.fn(async () => []), getClaudeSettings: vi.fn(async () => ({})), getEffortPolicy: vi.fn(async () => ({ locked: null, max: null })) } };
});

afterEach(() => { cleanup(); });

function setup(overrides: Partial<React.ComponentProps<typeof SessionControlPickers>> = {}) {
  const setModel = vi.fn();
  const setEffort = vi.fn();
  const setPermissionMode = vi.fn();
  render(
    <SessionControlPickers
      engine="claude"
      model="sonnet"
      setModel={setModel}
      effort="high"
      setEffort={setEffort}
      permissionMode="acceptEdits"
      setPermissionMode={setPermissionMode}
      {...overrides}
    />,
  );
  return { setModel, setEffort, setPermissionMode };
}

const item = (label: string) => screen.getByTestId(`control-${label}`);

describe('SessionControlPickers — status-bar readouts that open pickers', () => {
  it('reads model and effort as one readout under the `model` label', () => {
    setup();
    expect(within(item('model')).getByText('model')).toBeTruthy();
    expect(within(item('model')).getByText('Sonnet')).toBeTruthy();
    expect(within(item('model')).getByText('High')).toBeTruthy();
    expect(screen.queryByTestId('control-effort')).toBeNull();
    expect(within(item('perms')).getByText('perms')).toBeTruthy();
    expect(within(item('perms')).getByText('Accept Edits')).toBeTruthy();
  });

  it('leads each readout with a glyph, like the rest of the bar', () => {
    setup();
    expect(item('model').querySelector('svg.lucide-zap')).toBeTruthy();
    for (const permissionMode of ['acceptEdits', 'plan', 'default', 'auto']) {
      cleanup();
      setup({ permissionMode });
      expect(item('perms').querySelectorAll('svg')).toHaveLength(1);
      expect(item('perms').querySelector('svg.lucide-shield-check')).toBeTruthy();
    }
  });

  it('tints the whole perms readout — glyph, label and value — in the mode color', () => {
    setup({ permissionMode: 'auto' });
    const button = within(item('perms')).getByRole('button');
    expect(button.className).toContain('text-yellow-600');
    for (const el of button.querySelectorAll('[class*="text-"]')) {
      expect(el.getAttribute('class')).not.toMatch(/text-(purple|muted|foreground)/);
    }
  });

  it('colors the model name by tier, leaving the glyph and label alone', async () => {
    const { SHADES, modelColor, screenChartMode } = await import('@/lib/costChartPalette');
    const rgb = (h: string) => `rgb(${[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(', ')})`;
    const mode = screenChartMode();
    const valueOf = () => within(item('model')).getByText(/Fable|Sonnet|Opus/);
    setup({ model: 'fable' });
    expect(valueOf().style.color).toBe(rgb(SHADES[mode].fable[0]));
    expect(within(item('model')).getByRole('button').style.color).toBe('');
    expect(within(item('model')).getByText('model').style.color).toBe('');
    cleanup();
    setup({ model: 'sonnet' });
    expect(valueOf().style.color).toBe(rgb(SHADES[mode].sonnet[0]));
    cleanup();
    setup({ model: 'default', activeDefaultModel: 'claude-opus-5-5' });
    expect(valueOf().style.color).toBe(rgb(modelColor('claude-opus-5-5', mode)));
  });

  it('gives the Codex readouts glyphs too', () => {
    setup({ engine: 'codex', model: 'gpt-5', effort: 'medium', permissionMode: 'default' });
    expect(item('model').querySelector('svg')).toBeTruthy();
    expect(item('effort').querySelector('svg')).toBeTruthy();
    expect(item('perms').querySelector('svg')).toBeTruthy();
  });

  it('separates the two with the same hairline the readouts use', () => {
    setup();
    expect(screen.getAllByTestId('status-divider')).toHaveLength(1);
  });

  it('reaches effort through the model dropdown', () => {
    const { setEffort } = setup();
    fireEvent.click(within(item('model')).getByRole('button'));
    fireEvent.click(screen.getByRole('button', { name: /effort/i }));
    fireEvent.click(screen.getByText('Low'));
    expect(setEffort).toHaveBeenCalledWith('low');
  });

  it('shows the level an organization lock runs, and disables every pick', async () => {
    const { api } = await import('@/lib/api');
    vi.mocked(api.getEffortPolicy).mockResolvedValueOnce({ locked: 'medium', max: null });
    const { setEffort } = setup({ configDir: '/cfg' });
    await waitFor(() => { expect(within(item('model')).getByText('Medium')).toBeTruthy(); });
    expect(within(item('model')).getByRole('button').getAttribute('title')).toContain('locked by your organization');
    fireEvent.click(within(item('model')).getByRole('button'));
    fireEvent.click(screen.getByRole('button', { name: /effort/i }));
    expect(screen.getByText('Your organization locked effort at Medium.')).toBeTruthy();
    fireEvent.click(screen.getByText('Low'));
    expect(setEffort).not.toHaveBeenCalled();
  });

  it('shows a capped pick at the cap, and disables only the levels above it', async () => {
    const { api } = await import('@/lib/api');
    vi.mocked(api.getEffortPolicy).mockResolvedValueOnce({ locked: null, max: 'medium' });
    const { setEffort } = setup({ configDir: '/cfg' });
    await waitFor(() => { expect(within(item('model')).getByText('Medium')).toBeTruthy(); });
    expect(within(item('model')).getByRole('button').getAttribute('title')).toContain('capped by settings');
    fireEvent.click(within(item('model')).getByRole('button'));
    fireEvent.click(screen.getByRole('button', { name: /effort/i }));
    expect(screen.getByText('Settings cap effort at Medium.')).toBeTruthy();
    fireEvent.click(screen.getByText('Extra High'));
    expect(setEffort).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Low'));
    expect(setEffort).toHaveBeenCalledWith('low');
  });

  it('offers the models the account catalog leaves out', () => {
    const { setModel } = setup();
    fireEvent.click(within(item('model')).getByRole('button'));
    fireEvent.click(screen.getByRole('button', { name: /more models/i }));
    fireEvent.click(screen.getByText('Opus 5.5'));
    expect(setModel).toHaveBeenCalledWith('claude-opus-5-5');
  });

  it('opens the permission menu on click and pushes the pick through', () => {
    const { setPermissionMode } = setup();
    fireEvent.click(within(item('perms')).getByRole('button'));
    fireEvent.click(screen.getByText('Plan'));
    expect(setPermissionMode).toHaveBeenCalledWith('plan');
  });

  it('marks the account\'s default permission mode in the menu', () => {
    setup({ permissionMode: 'plan', defaultPermissionMode: 'acceptEdits' });
    fireEvent.click(within(item('perms')).getByRole('button'));
    expect(screen.getByText('Accept Edits *')).toBeTruthy();
    expect(screen.getByText('* account default')).toBeTruthy();
  });

  it('re-reads the account\'s model pin when the catalog refresh key changes', async () => {
    const { api } = await import('@/lib/api');
    vi.mocked(api.getClaudeSettings).mockClear();
    const { rerender } = render(
      <SessionControlPickers engine="claude" configDir="/cfg" catalogRefreshKey={0} model="sonnet" setModel={vi.fn()} effort="high" setEffort={vi.fn()} permissionMode="default" setPermissionMode={vi.fn()} />,
    );
    await waitFor(() => { expect(vi.mocked(api.getClaudeSettings)).toHaveBeenCalledTimes(1); });
    rerender(
      <SessionControlPickers engine="claude" configDir="/cfg" catalogRefreshKey={1} model="sonnet" setModel={vi.fn()} effort="high" setEffort={vi.fn()} permissionMode="default" setPermissionMode={vi.fn()} />,
    );
    await waitFor(() => { expect(vi.mocked(api.getClaudeSettings)).toHaveBeenCalledTimes(2); });
  });

  it('opens the model menu on click and pushes the pick through', () => {
    const { setModel } = setup();
    fireEvent.click(within(item('model')).getByRole('button'));
    fireEvent.click(screen.getByText('Haiku'));
    expect(setModel).toHaveBeenCalledWith('haiku');
  });

  it('folds the account default into the model it resolves to, marked', () => {
    setup({ model: 'default', activeDefaultModel: 'claude-fable-5' });
    expect(within(item('model')).getByText(`Fable 5 ${ACCOUNT_DEFAULT_MARK}`)).toBeTruthy();
  });

  it('names the model readout after the model that actually ran', async () => {
    // The CLI advertises `claude-opus-5[1m]` as "Opus 5 (1M context)" while the
    // server resolves it to claude-opus-5-5.
    const { api } = await import('@/lib/api');
    vi.mocked(api.listSupportedModels).mockResolvedValueOnce([
      { value: 'claude-opus-5[1m]', displayName: 'Opus 5 (1M context)', description: 'Best for everyday, complex tasks' },
    ] as never);
    setup({
      model: 'claude-opus-5[1m]',
      configDir: '/cfg',
      activeDefaultModel: 'claude-opus-5-5',
    });
    await waitFor(() => {
      expect(within(item('model')).getByText('Opus 5.5')).toBeTruthy();
    });
  });

  it('names each readout for assistive tech, value included', () => {
    setup();
    expect(within(item('model')).getByRole('button', { name: /model.*sonnet/i })).toBeTruthy();
    expect(within(item('perms')).getByRole('button', { name: /perms.*accept edits/i })).toBeTruthy();
  });
});

describe('SessionControlPickers — Bypass on a session not launched in it', () => {
  // The CLI refuses a mid-session switch to Bypass unless spawned in Bypass.
  const openPerms = () => { fireEvent.click(within(item('perms')).getByRole('button')); };

  it('does not switch to Bypass, and says why', () => {
    const onRestartInBypass = vi.fn();
    const { setPermissionMode } = setup({ onRestartInBypass });
    openPerms();
    fireEvent.click(screen.getByText('Bypass'));
    expect(setPermissionMode).not.toHaveBeenCalled();
    expect(screen.getByText(/started in bypass/i)).toBeTruthy();
  });

  it('restarts the session in Bypass from the menu', () => {
    const onRestartInBypass = vi.fn();
    setup({ onRestartInBypass });
    openPerms();
    fireEvent.click(screen.getByRole('button', { name: /restart in bypass/i }));
    expect(onRestartInBypass).toHaveBeenCalledOnce();
  });

  it('still switches to the other modes', () => {
    const { setPermissionMode } = setup({ onRestartInBypass: vi.fn() });
    openPerms();
    fireEvent.click(screen.getByText('Plan'));
    expect(setPermissionMode).toHaveBeenCalledWith('plan');
  });

  it('offers Bypass normally when the session can reach it', () => {
    const { setPermissionMode } = setup();
    openPerms();
    expect(screen.queryByRole('button', { name: /restart in bypass/i })).toBeNull();
    fireEvent.click(screen.getByText('Bypass'));
    expect(setPermissionMode).toHaveBeenCalledWith('bypassPermissions');
  });
});

describe('SessionControlPickers — vertical centring', () => {
  // A popover readout's button must be block-level: an inline-flex one opens a
  // line box that lifts it ~1px. jsdom has no layout, so the display type is
  // what can be pinned.
  it('makes each picker button block-level so it centres with the plain readouts', () => {
    setup();
    for (const id of ['model', 'perms']) {
      const cls = within(item(id)).getByRole('button').className;
      expect(cls).toMatch(/(^|\s)flex(\s|$)/);
      expect(cls).not.toMatch(/\binline-flex\b/);
    }
  });
});

describe('SessionControlPickers — automatic permission check in flight', () => {
  it('swaps the perms value for `checking`, pulsing, while a call waits on its check', () => {
    setup({ checkingPermissions: 1 });
    expect(within(item('perms')).getByText('checking')).toBeTruthy();
    expect(within(item('perms')).queryByText('Accept Edits')).toBeNull();
    expect(item('perms').querySelector('button')?.className).toContain('animate-pulse');
  });

  it('counts parallel calls', () => {
    setup({ checkingPermissions: 3 });
    expect(within(item('perms')).getByText('checking 3')).toBeTruthy();
  });

  it('reads the mode again once nothing is checking', () => {
    setup({ checkingPermissions: 0 });
    expect(within(item('perms')).getByText('Accept Edits')).toBeTruthy();
    expect(item('perms').querySelector('button')?.className).not.toContain('animate-pulse');
  });
});
