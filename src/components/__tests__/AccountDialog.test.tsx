// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor, within } from '@testing-library/react';
import type { Account, CodexAuthStatus } from '@/lib/api';

// Hoisted: bare consts would land after the hoisted vi.mock factory.
const { apiMock, useCodexAuthStatusMock } = vi.hoisted(() => ({
  apiMock: {
    getHomeDirectory: vi.fn(),
    codexLogout: vi.fn(),
    getCodexBinaryPath: vi.fn(),
    subscribeCodexAuthStatus: vi.fn(),
    listSupportedModels: vi.fn(),
    getClaudeSettings: vi.fn(),
    probeAccountAuthStatus: vi.fn(),
  },
  useCodexAuthStatusMock: vi.fn(),
}));

const { platformMock, signInBrowserMock } = vi.hoisted(() => ({
  platformMock: { isDesktop: true, listBrowsers: vi.fn() },
  signInBrowserMock: { getSignInBrowser: vi.fn(), setSignInBrowser: vi.fn() },
}));
vi.mock('@/lib/platform', () => ({ platform: platformMock }));
vi.mock('@/lib/signInBrowser', () => signInBrowserMock);

vi.mock('@/lib/api', () => ({
  api: apiMock,
}));

vi.mock('@/hooks/useCodexAuthStatus', () => ({
  useCodexAuthStatus: useCodexAuthStatusMock,
}));

// Stubbed: CodexSignInModal pulls in xterm, IconPicker framer-motion.
vi.mock('@/components/codex/CodexSignInModal', () => ({
  CodexSignInModal: () => <div data-testid="codex-signin-modal" />,
}));

vi.mock('../IconPicker', () => ({
  IconPicker: () => <div data-testid="icon-picker" />,
  ICON_MAP: { user: () => <span data-testid="icon-user" /> },
}));

beforeEach(() => {
  apiMock.getHomeDirectory.mockReset().mockResolvedValue('/home/test');
  apiMock.codexLogout.mockReset().mockResolvedValue(undefined);
  apiMock.listSupportedModels.mockReset().mockResolvedValue([]);
  apiMock.getClaudeSettings.mockReset().mockResolvedValue({});
  apiMock.probeAccountAuthStatus.mockReset().mockResolvedValue(null);
  useCodexAuthStatusMock.mockReset().mockReturnValue(null);
  platformMock.isDesktop = true;
  platformMock.listBrowsers.mockReset().mockResolvedValue([
    { bundleId: 'com.google.Chrome', name: 'Google Chrome' },
    { bundleId: 'com.apple.Safari', name: 'Safari' },
  ]);
  signInBrowserMock.getSignInBrowser.mockReset().mockResolvedValue(null);
  signInBrowserMock.setSignInBrowser.mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
});

import { AccountDialog } from '../AccountDialog';

function makeAccount(overrides: Partial<Account> = {}): Account {
  return {
    id: 1,
    name: 'Personal',
    config_dir: '/home/test/.codex',
    engine: 'codex',
    subscription_label: 'Plus',
    has_cost: true,
    color: '#3b82f6',
    icon: 'user',
    session_defaults: {},
    cli_path: null,
    expected_email: null,
    created_at: '',
    updated_at: '',
    ...overrides,
  };
}

describe('AccountDialog', () => {
  it('add mode: engine radios enabled, Claude default; no Thinking dropdown on either engine', () => {
    render(
      <AccountDialog mode="add" open={true} onClose={() => {}} onSave={() => {}} />,
    );

    const claudeRadio = screen.getByRole('radio', { name: /claude/i });
    const codexRadio = screen.getByRole('radio', { name: /codex/i });

    expect((claudeRadio as HTMLInputElement).disabled).toBe(false);
    expect((codexRadio as HTMLInputElement).disabled).toBe(false);
    expect((claudeRadio as HTMLInputElement).checked).toBe(true);

    expect(screen.queryByLabelText(/thinking/i)).toBeNull();

    fireEvent.click(codexRadio);
    expect((codexRadio as HTMLInputElement).checked).toBe(true);
    expect(screen.queryByLabelText(/thinking/i)).toBeNull();
  });

  describe('look', () => {
    it('picks the color from one well and shows the badge it makes', () => {
      const onSave = vi.fn();
      render(<AccountDialog mode="add" open={true} onClose={() => {}} onSave={onSave} />);
      fireEvent.change(screen.getByLabelText(/name/i), { target: { value: 'Side' } });
      fireEvent.change(screen.getByLabelText(/subscription/i), { target: { value: 'Pro' } });
      fireEvent.change(screen.getByLabelText('Account color'), { target: { value: '#10b981' } });
      const preview = screen.getByTestId('account-look-preview');
      expect(preview.textContent).toContain('Side');
      expect(preview.textContent).toContain('Pro');
      expect(screen.getByLabelText<HTMLInputElement>('Account color').value).toBe('#10b981');
      expect(screen.queryByRole('button', { name: /select color/i })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: /^save/i }));
      expect(onSave.mock.calls[0][0].color).toBe('#10b981');
    });
  });

  describe('Remote Control default', () => {
    const box = () => screen.getByLabelText<HTMLInputElement>('Remote Control on');

    it('is off for a new account and is saved only when ticked', () => {
      const onSave = vi.fn();
      render(<AccountDialog mode="add" open={true} onClose={() => {}} onSave={onSave} />);
      expect(box().checked).toBe(false);
      fireEvent.click(box());
      fireEvent.click(screen.getByRole('button', { name: /^save/i }));
      expect(onSave.mock.calls[0][0].sessionDefaults).toMatchObject({ remoteControl: true });
    });

    it('seeds from the account and drops the key when unticked', () => {
      const onSave = vi.fn();
      render(
        <AccountDialog
          mode="edit"
          account={makeAccount({ engine: 'claude', config_dir: '/home/test/.claude-x', session_defaults: { remoteControl: true } })}
          open={true}
          onClose={() => {}}
          onSave={onSave}
        />,
      );
      expect(box().checked).toBe(true);
      fireEvent.click(box());
      fireEvent.click(screen.getByRole('button', { name: /^save/i }));
      expect('remoteControl' in onSave.mock.calls[0][0].sessionDefaults).toBe(false);
    });

    it('wears the same icon as the status-bar item', () => {
      render(<AccountDialog mode="add" open={true} onClose={() => {}} onSave={() => {}} />);
      const icon = screen.getByTestId('account-remote-default').querySelector('svg');
      expect(icon?.getAttribute('class')).toContain('lucide-monitor-smartphone');
      expect(icon?.getAttribute('class')).toContain('text-emerald-400');
    });

    it('is a switch in a row named Remote Control, after the label, with its help line', () => {
      render(<AccountDialog mode="add" open={true} onClose={() => {}} onSave={() => {}} />);
      const row = screen.getByRole('group', { name: 'Remote Control' });
      const toggle = within(row).getByRole('switch');
      const text = within(row).getByText('Remote Control');
      expect(text.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(row.textContent).toContain('Lists each new session on claude.ai so a phone can reach it.');
      expect(row.querySelector('input[type="checkbox"]:not(.sr-only)')).toBeNull();
    });

    it('is not offered for a codex account', () => {
      render(<AccountDialog mode="edit" account={makeAccount({ engine: 'codex' })} open={true} onClose={() => {}} onSave={() => {}} />);
      expect(screen.queryByLabelText(/remote control/i)).toBeNull();
      expect(screen.queryByRole('group', { name: 'Remote Control' })).toBeNull();
    });
  });

  describe('layout', () => {
    it('groups the fields into titled cards, folders last', () => {
      render(<AccountDialog mode="edit" account={makeAccount({ engine: 'claude', config_dir: '/home/test/.claude-x' })} open={true} onClose={() => {}} onSave={() => {}} />);
      const cards = screen.getAllByRole('region').map((r) => r.getAttribute('aria-labelledby') && document.getElementById(r.getAttribute('aria-labelledby')!)?.textContent);
      expect(cards).toEqual(['Identity', 'Sign-in', 'Appearance', 'New sessions start with', 'Folders']);
      const identity = screen.getByRole('region', { name: 'Identity' });
      expect(within(identity).getByLabelText('Name')).toBeTruthy();
      expect(within(identity).getByLabelText('Subscription label')).toBeTruthy();
      const signIn = screen.getByRole('region', { name: 'Sign-in' });
      expect(within(signIn).getByLabelText('Config directory')).toBeTruthy();
      expect(within(signIn).getByLabelText('Expected email')).toBeTruthy();
      expect(within(signIn).getByLabelText('Account-associated browser')).toBeTruthy();
      const sessions = screen.getByRole('region', { name: 'New sessions start with' });
      for (const name of ['Model', 'Effort', 'Permissions', 'Remote Control']) {
        expect(within(sessions).getByRole('group', { name })).toBeTruthy();
      }
      expect(screen.getByTestId('account-folders').contains(screen.getByRole('region', { name: 'Folders' }))).toBe(true);
    });

    it('shows the preview badge in the header, beside the title', () => {
      render(<AccountDialog mode="add" open={true} onClose={() => {}} onSave={() => {}} />);
      const header = screen.getByRole('heading', { name: 'Add account' }).closest('[data-account-dialog-header]');
      expect(header?.contains(screen.getByTestId('account-look-preview'))).toBe(true);
    });

    it('puts the color well and icon picker in one Badge row', () => {
      render(<AccountDialog mode="add" open={true} onClose={() => {}} onSave={() => {}} />);
      const badge = screen.getByRole('group', { name: 'Badge' });
      expect(within(badge).getByLabelText('Account color')).toBeTruthy();
      expect(within(badge).getByRole('button', { name: 'Icon: user' })).toBeTruthy();
    });
  });

  describe('status bar shows', () => {
    const radio = (name: string) => within(screen.getByRole('radiogroup', { name: 'Status bar shows' })).getByRole('radio', { name });

    it('seeds from has_cost and saves the other choice', () => {
      const onSave = vi.fn();
      render(<AccountDialog mode="edit" account={makeAccount({ engine: 'claude', has_cost: false })} open={true} onClose={() => {}} onSave={onSave} />);
      expect(radio('Usage limits').getAttribute('aria-checked')).toBe('true');
      expect(radio('Cost').getAttribute('aria-checked')).toBe('false');
      fireEvent.click(radio('Cost'));
      expect(radio('Cost').getAttribute('aria-checked')).toBe('true');
      fireEvent.click(screen.getByRole('button', { name: /^save/i }));
      expect(onSave.mock.calls[0][0].hasCost).toBe(true);
    });

    it('lives in the account-has-cost row', () => {
      render(<AccountDialog mode="add" open={true} onClose={() => {}} onSave={() => {}} />);
      expect(screen.getByTestId('account-has-cost').contains(screen.getByRole('radiogroup', { name: 'Status bar shows' }))).toBe(true);
    });
  });

  it('offers no engine choice when editing: an account cannot change engine', () => {
    render(<AccountDialog mode="edit" account={makeAccount({ engine: 'codex' })} open={true} onClose={() => {}} onSave={() => {}} />);
    expect(screen.queryByRole('radio', { name: /claude|codex/i })).toBeNull();
  });

  describe('folders', () => {
    const open = (onSave = vi.fn()) => {
      render(
        <AccountDialog
          mode="edit"
          account={makeAccount({ engine: 'claude', config_dir: '/home/test/.claude-x' })}
          folders={['~/Repos/personal', '~/Notes']}
          open={true}
          onClose={() => {}}
          onSave={onSave}
        />,
      );
      return onSave;
    };
    const save = () => { fireEvent.click(screen.getByRole('button', { name: /^save/i })); };

    it("lists the account's folders and saves them unchanged", () => {
      const onSave = open();
      const section = screen.getByTestId('account-folders');
      expect(section.textContent).toContain('~/Repos/personal');
      expect(section.textContent).toContain('~/Notes');
      save();
      expect(onSave.mock.calls[0][0].folders).toEqual(['~/Repos/personal', '~/Notes']);
    });

    it('removes one and adds another, trimmed, without duplicates', () => {
      const onSave = open();
      fireEvent.click(screen.getByRole('button', { name: 'Remove ~/Notes' }));
      const input = screen.getByLabelText('Folder to add');
      fireEvent.change(input, { target: { value: '  ~/Repos/side  ' } });
      fireEvent.click(screen.getByRole('button', { name: 'Add' }));
      fireEvent.change(input, { target: { value: '~/Repos/side' } });
      fireEvent.keyDown(input, { key: 'Enter' });
      save();
      expect(onSave.mock.calls[0][0].folders).toEqual(['~/Repos/personal', '~/Repos/side']);
    });

    it('keeps a folder that was typed but not added before Save', () => {
      const onSave = open();
      fireEvent.change(screen.getByLabelText('Folder to add'), { target: { value: '~/Scratch' } });
      save();
      expect(onSave.mock.calls[0][0].folders).toEqual(['~/Repos/personal', '~/Notes', '~/Scratch']);
    });

    it('starts empty for a new account', () => {
      const onSave = vi.fn();
      render(<AccountDialog mode="add" open={true} onClose={() => {}} onSave={onSave} />);
      save();
      expect(onSave.mock.calls[0][0].folders).toEqual([]);
    });
  });

  describe('delete', () => {
    it('asks for a second click before deleting', () => {
      const onDelete = vi.fn();
      render(<AccountDialog mode="edit" account={makeAccount({ engine: 'claude' })} open={true} onClose={() => {}} onSave={() => {}} onDelete={onDelete} />);
      fireEvent.click(screen.getByRole('button', { name: 'Delete account' }));
      expect(onDelete).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Click again to delete' }));
      expect(onDelete).toHaveBeenCalledTimes(1);
    });

    it('is not offered when adding', () => {
      render(<AccountDialog mode="add" open={true} onClose={() => {}} onSave={() => {}} onDelete={() => {}} />);
      expect(screen.queryByRole('button', { name: 'Delete account' })).toBeNull();
    });
  });

  it('edit + codex + authenticated: shows the email and a Sign out button', () => {
    const status: CodexAuthStatus = {
      authenticated: true,
      mode: 'oauth',
      email: 'x@y.com',
    };
    useCodexAuthStatusMock.mockReturnValue(status);

    render(
      <AccountDialog
        mode="edit"
        account={makeAccount({ engine: 'codex' })}
        open={true}
        onClose={() => {}}
        onSave={() => {}}
      />,
    );

    expect(screen.getByText('x@y.com')).toBeTruthy();
    expect(screen.getByRole('button', { name: /sign out/i })).toBeTruthy();
  });

  it('Save fires onSave with the entered/toggled values including hasCost:false', () => {
    const onSave = vi.fn();
    render(
      <AccountDialog mode="add" open={true} onClose={() => {}} onSave={onSave} />,
    );

    fireEvent.change(screen.getByLabelText(/name/i), {
      target: { value: 'My Account' },
    });
    fireEvent.change(screen.getByLabelText(/config directory/i), {
      target: { value: '/home/test/.claude-x' },
    });
    fireEvent.change(screen.getByLabelText(/subscription/i), {
      target: { value: 'Max' },
    });
    fireEvent.click(screen.getByRole('radio', { name: 'Usage limits' }));

    fireEvent.click(screen.getByRole('button', { name: /save/i }));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'My Account',
        configDir: '/home/test/.claude-x',
        engine: 'claude',
        subscriptionLabel: 'Max',
        hasCost: false,
      }),
    );
  });

  describe('expected email', () => {
    const claudeAccount = (overrides: Partial<Account> = {}): Account =>
      makeAccount({ engine: 'claude', config_dir: '/home/test/.claude', ...overrides });

    it('edit mode seeds the email field from account.expected_email', () => {
      render(
        <AccountDialog
          mode="edit"
          account={claudeAccount({ expected_email: 'a@example.com' })}
          open={true}
          onClose={() => {}}
          onSave={() => {}}
        />,
      );
      expect(screen.getByLabelText<HTMLInputElement>(/^expected email$/i).value).toBe(
        'a@example.com',
      );
    });

    it('saves the typed email as expectedEmail', () => {
      const onSave = vi.fn();
      render(
        <AccountDialog
          mode="edit"
          account={claudeAccount()}
          open={true}
          onClose={() => {}}
          onSave={onSave}
        />,
      );
      fireEvent.change(screen.getByLabelText(/^expected email$/i), {
        target: { value: 'b@example.com' },
      });
      fireEvent.click(screen.getByRole('button', { name: /save/i }));
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({ expectedEmail: 'b@example.com' }),
      );
    });

    it('saves null when the field is emptied, so the check is turned off', () => {
      const onSave = vi.fn();
      render(
        <AccountDialog
          mode="edit"
          account={claudeAccount({ expected_email: 'a@example.com' })}
          open={true}
          onClose={() => {}}
          onSave={onSave}
        />,
      );
      fireEvent.change(screen.getByLabelText(/^expected email$/i), { target: { value: '' } });
      fireEvent.click(screen.getByRole('button', { name: /save/i }));
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({ expectedEmail: null }),
      );
    });

    it('trims whitespace-only input to null rather than storing blanks', () => {
      const onSave = vi.fn();
      render(
        <AccountDialog
          mode="edit"
          account={claudeAccount({ expected_email: 'a@example.com' })}
          open={true}
          onClose={() => {}}
          onSave={onSave}
        />,
      );
      fireEvent.change(screen.getByLabelText(/^expected email$/i), { target: { value: '   ' } });
      fireEvent.click(screen.getByRole('button', { name: /save/i }));
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({ expectedEmail: null }),
      );
    });

    it('Use current sign-in fills the field from the CLI probe and says who is signed in', async () => {
      apiMock.probeAccountAuthStatus.mockResolvedValue({
        loggedIn: true,
        email: 'detected@example.com',
        authMethod: 'claude.ai',
        apiProvider: 'firstParty',
        orgName: 'Org',
        subscriptionType: 'max',
      });
      render(
        <AccountDialog
          mode="edit"
          account={claudeAccount()}
          open={true}
          onClose={() => {}}
          onSave={() => {}}
        />,
      );
      fireEvent.click(screen.getByRole('button', { name: 'Use current' }));
      await waitFor(() => {
        expect(screen.getByLabelText<HTMLInputElement>(/^expected email$/i).value).toBe(
          'detected@example.com',
        );
      });
      expect(apiMock.probeAccountAuthStatus).toHaveBeenCalledWith('/home/test/.claude');
      expect(screen.getByTestId('account-email-result').textContent).toBe('Signed in as detected@example.com');
    });

    it('Use current sign-in says so when nobody is signed in', async () => {
      apiMock.probeAccountAuthStatus.mockResolvedValue({
        loggedIn: false,
        email: null,
        authMethod: null,
        apiProvider: null,
        orgName: null,
        subscriptionType: null,
      });
      render(
        <AccountDialog
          mode="edit"
          account={claudeAccount()}
          open={true}
          onClose={() => {}}
          onSave={() => {}}
        />,
      );
      fireEvent.click(screen.getByRole('button', { name: 'Use current' }));
      await waitFor(() => {
        expect(screen.getByTestId('account-email-result').textContent).toBe('Not signed in');
      });
    });

    it('explains the check under the field', () => {
      render(<AccountDialog mode="edit" account={claudeAccount()} open={true} onClose={() => {}} onSave={() => {}} />);
      expect(screen.getByText('Warns when signed in as someone else. Blank skips the check.')).toBeTruthy();
    });

    it('does not render the email field for codex accounts', () => {
      render(
        <AccountDialog
          mode="edit"
          account={makeAccount({ engine: 'codex' })}
          open={true}
          onClose={() => {}}
          onSave={() => {}}
        />,
      );
      expect(screen.queryByLabelText(/^expected email$/i)).toBeNull();
    });
  });
});

describe('AccountDialog — sign-in browser', () => {
  const claude = () => makeAccount({ engine: 'claude', config_dir: '/home/test/.claude-work' });

  it("lists the Mac's browsers and shows the account's current choice", async () => {
    signInBrowserMock.getSignInBrowser.mockResolvedValue('com.apple.Safari');
    render(<AccountDialog mode="edit" account={claude()} open onClose={() => {}} onSave={() => {}} />);
    const select = await screen.findByLabelText<HTMLSelectElement>('Account-associated browser');
    await waitFor(() => { expect(select.value).toBe('com.apple.Safari'); });
    expect([...select.options].map((o) => o.textContent)).toEqual(['Default browser', 'Google Chrome', 'Safari']);
    expect(signInBrowserMock.getSignInBrowser).toHaveBeenCalledWith('/home/test/.claude-work');
    expect(screen.getByText('Sign-in, MCP auth, claude.ai and transcript links open here.')).toBeTruthy();
  });

  it('stores the choice on Save', async () => {
    render(<AccountDialog mode="edit" account={claude()} open onClose={() => {}} onSave={() => {}} />);
    const select = await screen.findByLabelText('Account-associated browser');
    await screen.findByRole('option', { name: 'Google Chrome' });
    fireEvent.change(select, { target: { value: 'com.google.Chrome' } });
    fireEvent.click(screen.getByRole('button', { name: /save/i }));
    await waitFor(() => {
      expect(signInBrowserMock.setSignInBrowser).toHaveBeenCalledWith('/home/test/.claude-work', 'com.google.Chrome');
    });
  });

  it('is not offered where the browser cannot be chosen, or for Codex', () => {
    platformMock.isDesktop = false;
    render(<AccountDialog mode="edit" account={claude()} open onClose={() => {}} onSave={() => {}} />);
    expect(screen.queryByLabelText('Account-associated browser')).toBeNull();
    cleanup();
    platformMock.isDesktop = true;
    render(<AccountDialog mode="edit" account={makeAccount()} open onClose={() => {}} onSave={() => {}} />);
    expect(screen.queryByLabelText('Account-associated browser')).toBeNull();
  });
});
