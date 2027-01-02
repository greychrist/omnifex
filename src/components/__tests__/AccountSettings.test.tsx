// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor, within } from '@testing-library/react';
import type { Account } from '@/lib/api';

// Hoisted: bare consts would land after the hoisted vi.mock factory.
const { apiMock } = vi.hoisted(() => ({
  apiMock: {
    listAccounts: vi.fn(),
    listPathRules: vi.fn(),
    listProjectOverrides: vi.fn(),
    createAccount: vi.fn(),
    updateAccount: vi.fn(),
    deleteAccount: vi.fn(),
    addPathRule: vi.fn(),
    removePathRule: vi.fn(),
    scanForNewAccounts: vi.fn(),
    explainAccountResolution: vi.fn(),
    getHomeDirectory: vi.fn(),
    accountIdentityVerdict: vi.fn(),
    subscribeAccountIdentity: vi.fn(),
    accountLoginExpiry: vi.fn(),
    claudeLogout: vi.fn(),
  },
}));

vi.mock('@/lib/api', () => ({
  api: apiMock,
}));

vi.mock('@/contexts/AccountsContext', () => ({
  useAccounts: () => ({
    accounts: [],
    refresh: async () => {},
    getColor: () => null,
    getIcon: () => null,
    getAccountType: () => null,
  }),
}));

vi.mock('@/components/ClaudeSignInModal', () => ({
  ClaudeSignInModal: (props: { open: boolean; configDir: string; onAuthenticated?: (a: unknown) => void }) =>
    props.open ? (
      <div data-testid="sign-in-modal">
        {props.configDir}
        <button type="button" onClick={() => { props.onAuthenticated?.({}); }}>Finish sign-in</button>
      </div>
    ) : null,
}));

vi.mock('@/components/AccountBadge', () => ({
  AccountBadge: ({ name }: { name: string }) => <span data-testid="account-badge">{name}</span>,
}));

// AccountDialog pulls in xterm and framer-motion; the stub names its mode and
// exposes a Save button.
const SAVE_PAYLOAD = {
  name: 'Edited',
  configDir: '/home/test/.claude-edited',
  engine: 'claude' as const,
  subscriptionLabel: 'Pro',
  hasCost: true,
  color: '#ff0000',
  icon: 'user',
  sessionDefaults: {},
  folders: ['~/Repos/personal', '~/New'],
};

vi.mock('@/components/AccountDialog', () => ({
  AccountDialog: (props: {
    open: boolean;
    mode: 'add' | 'edit';
    onSave: (payload: typeof SAVE_PAYLOAD) => void;
    onDelete?: () => void;
    folders?: string[];
  }) =>
    props.open ? (
      <div role="dialog" aria-label={props.mode === 'add' ? 'Add account' : 'Edit account'}>
        <span data-testid="dialog-folders">{(props.folders ?? []).join('|')}</span>
        <button type="button" onClick={() => { props.onSave(SAVE_PAYLOAD); }}>
          Dialog Save
        </button>
        {props.onDelete && <button type="button" onClick={props.onDelete}>Dialog Delete</button>}
      </div>
    ) : null,
}));

afterEach(() => {
  cleanup();
});

import { AccountSettings } from '../AccountSettings';
import { SaveStatusProvider, SaveStatusBanner } from '../settings-panels/saveStatus';

function makeAccount(overrides: Partial<Account> = {}): Account {
  return {
    id: 1,
    name: 'Personal',
    config_dir: '/home/test/.claude-personal',
    engine: 'claude',
    subscription_label: 'Max',
    has_cost: false,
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

const CLAUDE_ACCOUNT = makeAccount({ id: 1, name: 'Personal', engine: 'claude' });
const CODEX_ACCOUNT = makeAccount({
  id: 2,
  name: 'Work',
  engine: 'codex',
  config_dir: '/home/test/.codex',
  subscription_label: 'Plus',
  has_cost: true,
});

beforeEach(() => {
  apiMock.listAccounts.mockReset().mockResolvedValue([CLAUDE_ACCOUNT, CODEX_ACCOUNT]);
  apiMock.listPathRules.mockReset().mockResolvedValue([]);
  apiMock.listProjectOverrides.mockReset().mockResolvedValue([]);
  apiMock.createAccount.mockReset().mockResolvedValue({ id: 9 });
  apiMock.updateAccount.mockReset().mockResolvedValue(undefined);
  apiMock.deleteAccount.mockReset().mockResolvedValue(undefined);
  apiMock.addPathRule.mockReset().mockResolvedValue(undefined);
  apiMock.removePathRule.mockReset().mockResolvedValue(undefined);
  apiMock.scanForNewAccounts.mockReset().mockResolvedValue([]);
  apiMock.explainAccountResolution.mockReset().mockResolvedValue(null);
  apiMock.getHomeDirectory.mockReset().mockResolvedValue('/home/test');
  apiMock.accountIdentityVerdict.mockReset().mockResolvedValue(null);
  apiMock.subscribeAccountIdentity.mockReset().mockReturnValue(() => {});
  apiMock.accountLoginExpiry.mockReset().mockResolvedValue(null);
  apiMock.claudeLogout.mockReset().mockResolvedValue(undefined);
});

describe('AccountSettings sign-in expiry', () => {
  it('shows when each Claude account sign-in ends, and asks nothing of Codex', async () => {
    apiMock.accountLoginExpiry.mockResolvedValue({ expiresAt: '2099-11-27T11:18:46.996Z', checkedAt: 'x' });
    render(<AccountSettings />);
    const cell = await screen.findByTestId('account-login-expiry');
    expect(cell.textContent).toMatch(/2099/);
    expect(cell.textContent).not.toMatch(/Sign-in ends/);
    expect(apiMock.accountLoginExpiry).toHaveBeenCalledWith('/home/test/.claude-personal', false);
    expect(apiMock.accountLoginExpiry).not.toHaveBeenCalledWith('/home/test/.codex', expect.anything());
  });

  it('colors a sign-in that is about to end', async () => {
    const soon = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000 + 60_000).toISOString();
    apiMock.accountLoginExpiry.mockResolvedValue({ expiresAt: soon, checkedAt: 'x' });
    render(<AccountSettings />);
    const cell = await screen.findByTestId('account-login-expiry');
    expect(cell.textContent).toMatch(/in 3 days/);
    expect(cell.className).toContain('text-amber-500');
  });
});

describe('AccountSettings', () => {
  it('renders Claude and Codex accounts in one list, engine-disambiguated', async () => {
    render(<AccountSettings />);

    expect(await screen.findByText('Personal')).toBeTruthy();
    expect(screen.getByText('Work')).toBeTruthy();

    expect(screen.getAllByText(/claude/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/codex/i).length).toBeGreaterThan(0);
  });

  it('clicking "Add account" opens the dialog in add mode', async () => {
    render(<AccountSettings />);
    await screen.findByText('Personal');

    fireEvent.click(screen.getByRole('button', { name: /add account/i }));

    expect(screen.getByRole('dialog', { name: /add account/i })).toBeTruthy();
  });

  it("clicking a row's Edit opens the dialog in edit mode", async () => {
    render(<AccountSettings />);
    await screen.findByText('Personal');

    fireEvent.click(screen.getByRole('button', { name: /edit personal/i }));

    expect(screen.getByRole('dialog', { name: /edit account/i })).toBeTruthy();
  });

  it('clicking "Scan for accounts" calls scanForNewAccounts and refreshes', async () => {
    apiMock.scanForNewAccounts.mockResolvedValue([CODEX_ACCOUNT]);
    render(<AccountSettings />);
    await screen.findByText('Personal');

    const callsBeforeScan = apiMock.listAccounts.mock.calls.length;

    fireEvent.click(screen.getByRole('button', { name: /scan for accounts/i }));

    await waitFor(() => {
      expect(apiMock.scanForNewAccounts).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(apiMock.listAccounts.mock.calls.length).toBeGreaterThan(callsBeforeScan);
    });
  });

  it('saving from add mode calls createAccount with the engine', async () => {
    render(<AccountSettings />);
    await screen.findByText('Personal');

    fireEvent.click(screen.getByRole('button', { name: /add account/i }));
    fireEvent.click(screen.getByRole('button', { name: /dialog save/i }));

    await waitFor(() => {
      expect(apiMock.createAccount).toHaveBeenCalledTimes(1);
    });
    expect(apiMock.createAccount).toHaveBeenCalledWith(
      expect.objectContaining({ engine: 'claude', name: 'Edited' }),
    );
    expect(apiMock.updateAccount).not.toHaveBeenCalled();
  });

  it('saving from edit mode calls updateAccount with the row account id', async () => {
    render(<AccountSettings />);
    await screen.findByText('Personal');

    fireEvent.click(screen.getByRole('button', { name: /edit work/i }));
    fireEvent.click(screen.getByRole('button', { name: /dialog save/i }));

    await waitFor(() => {
      expect(apiMock.updateAccount).toHaveBeenCalledTimes(1);
    });
    expect(apiMock.updateAccount).toHaveBeenCalledWith(2, expect.objectContaining({ name: 'Edited' }));
    expect(apiMock.createAccount).not.toHaveBeenCalled();
  });

  it('deleting an account calls deleteAccount and refreshes', async () => {
    render(<AccountSettings />);
    await screen.findByText('Personal');

    fireEvent.click(screen.getByRole('button', { name: /edit personal/i }));
    fireEvent.click(screen.getByRole('button', { name: /dialog delete/i }));

    await waitFor(() => {
      expect(apiMock.deleteAccount).toHaveBeenCalledWith(1);
    });
    await waitFor(() => { expect(screen.queryByRole('dialog')).toBeNull(); });
  });

  describe('folders', () => {
    const RULES = [
      { id: 11, account_id: 1, account_name: 'Personal', account_engine: 'claude', path_prefix: '~/Repos/personal', priority: 0 },
      { id: 12, account_id: 1, account_name: 'Personal', account_engine: 'claude', path_prefix: '~/Old', priority: 0 },
      { id: 13, account_id: 2, account_name: 'Work', account_engine: 'codex', path_prefix: '~/Repos/work', priority: 0 },
    ];
    beforeEach(() => { apiMock.listPathRules.mockResolvedValue(RULES); });

    it("shows each account's folders on its own card, with no separate rules list", async () => {
      render(<AccountSettings />);
      await screen.findByText('~/Repos/work');
      const [personal, work] = screen.getAllByTestId('account-card-folders');
      expect(personal.textContent).toContain('~/Repos/personal');
      expect(personal.textContent).toContain('~/Old');
      expect(personal.textContent).not.toContain('~/Repos/work');
      expect(work.textContent).toContain('~/Repos/work');
      expect(screen.queryByText('Path Rules')).toBeNull();
    });

    it("hands the dialog the edited account's folders", async () => {
      render(<AccountSettings />);
      await screen.findByText('~/Repos/work');
      fireEvent.click(screen.getByRole('button', { name: /edit personal/i }));
      expect(screen.getByTestId('dialog-folders').textContent).toBe('~/Repos/personal|~/Old');
    });

    it('on save, removes the rules that were dropped and adds the new ones, for that account only', async () => {
      render(<AccountSettings />);
      await screen.findByText('~/Repos/work');
      fireEvent.click(screen.getByRole('button', { name: /edit personal/i }));
      fireEvent.click(screen.getByRole('button', { name: /dialog save/i }));
      await waitFor(() => { expect(apiMock.addPathRule).toHaveBeenCalledWith(1, '~/New'); });
      expect(apiMock.addPathRule).toHaveBeenCalledTimes(1);
      expect(apiMock.removePathRule).toHaveBeenCalledTimes(1);
      expect(apiMock.removePathRule).toHaveBeenCalledWith(12);
    });

    it("gives a new account's folders to the account just created", async () => {
      render(<AccountSettings />);
      await screen.findByText('~/Repos/work');
      fireEvent.click(screen.getByRole('button', { name: /add account/i }));
      fireEvent.click(screen.getByRole('button', { name: /dialog save/i }));
      await waitFor(() => { expect(apiMock.addPathRule).toHaveBeenCalledWith(9, '~/New'); });
      expect(apiMock.addPathRule).toHaveBeenCalledWith(9, '~/Repos/personal');
      expect(apiMock.removePathRule).not.toHaveBeenCalled();
    });
  });

  describe('sign-in from the card', () => {
    const personal = () => screen.getAllByTestId('account-card')[0];
    const within_ = (name: RegExp | string) => {
      const found = Array.from(personal().querySelectorAll('button')).find((b) =>
        typeof name === 'string' ? b.textContent === name : name.test(b.textContent ?? ''));
      if (!found) throw new Error(`no button ${String(name)}`);
      return found;
    };

    it('re-authenticates through the same sign-in dialog as the account popover, then re-reads the expiry', async () => {
      render(<AccountSettings />);
      await screen.findByText('Personal');
      const before = apiMock.accountLoginExpiry.mock.calls.length;
      fireEvent.click(within_('Re-authenticate'));
      expect(screen.getByTestId('sign-in-modal').textContent).toContain('/home/test/.claude-personal');
      fireEvent.click(screen.getByRole('button', { name: 'Finish sign-in' }));
      await waitFor(() => { expect(apiMock.accountLoginExpiry.mock.calls.length).toBeGreaterThan(before); });
    });

    it('signs out only on a second click', async () => {
      render(<AccountSettings />);
      await screen.findByText('Personal');
      fireEvent.click(within_('Sign out'));
      expect(apiMock.claudeLogout).not.toHaveBeenCalled();
      fireEvent.click(within_('Confirm sign out'));
      await waitFor(() => { expect(apiMock.claudeLogout).toHaveBeenCalledWith('/home/test/.claude-personal'); });
    });

    it('shows why a sign-out failed', async () => {
      apiMock.claudeLogout.mockRejectedValue(new Error('keychain locked'));
      render(<AccountSettings />);
      await screen.findByText('Personal');
      fireEvent.click(within_('Sign out'));
      fireEvent.click(within_('Confirm sign out'));
      expect(await screen.findByText('keychain locked')).toBeTruthy();
    });

    it('offers Sign in, and no Sign out, for an account that is signed out', async () => {
      apiMock.listAccounts.mockResolvedValue([makeAccount({ expected_email: 'a@b.c' })]);
      apiMock.accountIdentityVerdict.mockResolvedValue({ status: 'signed-out', expected: 'a@b.c', detected: null });
      render(<AccountSettings />);
      await screen.findByText('Not signed in');
      expect(within_('Sign in')).toBeTruthy();
      expect(Array.from(personal().querySelectorAll('button')).some((b) => /sign out/i.test(b.textContent ?? ''))).toBe(false);
    });

    it('has no sign-in controls on a Codex card', async () => {
      render(<AccountSettings />);
      await screen.findByText('Work');
      const codex = screen.getAllByTestId('account-card')[1];
      expect(codex.textContent).not.toMatch(/Re-authenticate|Sign out/);
    });
  });

  describe('card', () => {
    it('sums up what new sessions start with, and whether Remote Control is on', async () => {
      apiMock.listAccounts.mockResolvedValue([
        makeAccount({ id: 1, name: 'Personal', session_defaults: { model: 'opus', effort: 'high', permissionMode: 'acceptEdits', remoteControl: true } }),
        makeAccount({ id: 3, name: 'Bare' }),
        CODEX_ACCOUNT,
      ]);
      render(<AccountSettings />);
      await screen.findByText('Bare');
      const [personal, bare, codex] = screen.getAllByTestId('account-card-defaults');
      expect(personal.textContent).toContain('opus · high effort · acceptEdits');
      expect(personal.textContent).toContain('Remote on');
      expect(bare.textContent).toContain('CLI defaults');
      expect(bare.textContent).toContain('Remote off');
      expect(codex.textContent).not.toMatch(/Remote/);
    });
  });

  describe('which account does a folder use', () => {
    it('names the account and the reason', async () => {
      apiMock.explainAccountResolution.mockResolvedValue({
        account: { name: 'Personal', subscription_label: 'Max', config_dir: '/x', color: null },
        match_type: 'path_rule',
        match_detail: '~/Repos/personal',
      });
      render(<AccountSettings />);
      await screen.findByText('Personal');
      fireEvent.change(screen.getByLabelText('Project path'), { target: { value: ' ~/Repos/personal/omnifex ' } });
      fireEvent.click(screen.getByRole('button', { name: 'Check' }));
      const result = await screen.findByTestId('folder-check-result');
      expect(apiMock.explainAccountResolution).toHaveBeenCalledWith('~/Repos/personal/omnifex');
      expect(result.textContent).toContain('Personal');
      expect(result.textContent).toContain('inside one of its folders');
      expect(result.textContent).toContain('~/Repos/personal');
    });

    it('says so when no account would be used', async () => {
      render(<AccountSettings />);
      await screen.findByText('Personal');
      fireEvent.change(screen.getByLabelText('Project path'), { target: { value: '/nowhere' } });
      fireEvent.keyDown(screen.getByLabelText('Project path'), { key: 'Enter' });
      expect(await screen.findByText(/No account would be resolved/)).toBeTruthy();
    });

    it('lists pinned projects, or says there are none', async () => {
      const first = render(<AccountSettings />);
      await screen.findByText('Personal');
      expect(screen.getByText('None.')).toBeTruthy();
      first.unmount();
      apiMock.listProjectOverrides.mockResolvedValue([{ project_path: '/p/pinned', account_id: 1, account_name: 'Personal' }]);
      render(<AccountSettings />);
      expect(await screen.findByText('/p/pinned')).toBeTruthy();
    });
  });

  describe('save feedback', () => {
    const renderWithIndicator = () =>
      render(
        <SaveStatusProvider>
          <SaveStatusBanner />
          <AccountSettings />
        </SaveStatusProvider>,
      );

    it('reports a saved account in the save indicator', async () => {
      renderWithIndicator();
      await screen.findByText('Personal');
      fireEvent.click(screen.getByRole('button', { name: /add account/i }));
      fireEvent.click(screen.getByRole('button', { name: /dialog save/i }));
      await waitFor(() => { expect(screen.getByRole('status').textContent).toMatch(/Saved/); });
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('reports a failed account save and keeps the dialog open', async () => {
      apiMock.createAccount.mockRejectedValue(new Error('config dir already in use'));
      renderWithIndicator();
      await screen.findByText('Personal');
      fireEvent.click(screen.getByRole('button', { name: /add account/i }));
      fireEvent.click(screen.getByRole('button', { name: /dialog save/i }));
      await waitFor(() => {
        expect(screen.getByRole('status').textContent).toMatch(/config dir already in use/);
      });
      expect(screen.getByRole('dialog')).toBeTruthy();
    });

    it('reports a failed delete', async () => {
      apiMock.deleteAccount.mockRejectedValue(new Error('account has open sessions'));
      renderWithIndicator();
      await screen.findByText('Personal');
      fireEvent.click(screen.getByRole('button', { name: /edit personal/i }));
      fireEvent.click(screen.getByRole('button', { name: /dialog delete/i }));
      await waitFor(() => {
        expect(screen.getByRole('status').textContent).toMatch(/account has open sessions/);
      });
    });
  });

  describe('account identity badge', () => {
    const WITH_EXPECTATION = makeAccount({
      id: 1,
      name: 'Personal',
      expected_email: 'work@example.com',
    });

    it('shows a mismatch badge when the detected email differs from expected', async () => {
      apiMock.listAccounts.mockResolvedValue([WITH_EXPECTATION]);
      apiMock.accountIdentityVerdict.mockResolvedValue({
        status: 'mismatch',
        expected: 'work@example.com',
        detected: 'personal@example.com',
        configDir: '/home/test/.claude-personal',
      });

      render(<AccountSettings />);

      expect(await screen.findByText(/signed in as personal@example\.com/i)).toBeTruthy();
    });

    it('shows the verified email when expected and detected agree', async () => {
      apiMock.listAccounts.mockResolvedValue([WITH_EXPECTATION]);
      apiMock.accountIdentityVerdict.mockResolvedValue({
        status: 'verified',
        expected: 'work@example.com',
        detected: 'WORK@example.com',
        configDir: '/home/test/.claude-personal',
      });

      render(<AccountSettings />);

      expect(await screen.findByText(/verified: WORK@example\.com/i)).toBeTruthy();
      expect(screen.queryByText(/signed in as/i)).toBeNull();
      expect(screen.queryByText(/not signed in/i)).toBeNull();
    });

    it('distinguishes an unreadable identity from being signed out', async () => {
      apiMock.listAccounts.mockResolvedValue([WITH_EXPECTATION]);
      apiMock.accountIdentityVerdict.mockRejectedValue(new Error('IPC blew up'));

      render(<AccountSettings />);

      expect(await screen.findByText(/couldn't verify/i)).toBeTruthy();
      expect(screen.queryByText(/not signed in/i)).toBeNull();
    });

    it('shows nothing at all for an account that opted out', async () => {
      apiMock.listAccounts.mockResolvedValue([makeAccount({ expected_email: null })]);

      render(<AccountSettings />);
      await screen.findByText('Personal');

      expect(screen.queryByText(/verified:/i)).toBeNull();
      expect(screen.queryByText(/couldn't verify/i)).toBeNull();
      expect(screen.queryByText(/not signed in/i)).toBeNull();
    });

    it('shows a not-signed-in badge when no identity can be read', async () => {
      apiMock.listAccounts.mockResolvedValue([WITH_EXPECTATION]);
      apiMock.accountIdentityVerdict.mockResolvedValue({
        status: 'signed-out',
        expected: 'work@example.com',
        detected: null,
        configDir: '/home/test/.claude-personal',
      });

      render(<AccountSettings />);

      expect(await screen.findByText(/not signed in/i)).toBeTruthy();
    });

    it('shows no verdict before the identity read resolves', async () => {
      apiMock.listAccounts.mockResolvedValue([WITH_EXPECTATION]);
      apiMock.accountIdentityVerdict.mockReturnValue(new Promise(() => { /* pending */ }));

      render(<AccountSettings />);
      await screen.findByText('Personal');

      expect(screen.queryByText(/not signed in/i)).toBeNull();
      expect(screen.queryByText(/signed in as/i)).toBeNull();
      expect(screen.queryByText(/verified:/i)).toBeNull();
      expect(screen.queryByText(/couldn't verify/i)).toBeNull();
    });

    it('clicking the badge re-checks', async () => {
      apiMock.listAccounts.mockResolvedValue([WITH_EXPECTATION]);
      apiMock.accountIdentityVerdict.mockResolvedValue({
        status: 'mismatch',
        expected: 'work@example.com',
        detected: 'personal@example.com',
        configDir: '/home/test/.claude-personal',
      });

      render(<AccountSettings />);
      await screen.findByText(/signed in as personal@example\.com/i);
      const callsBefore = apiMock.accountIdentityVerdict.mock.calls.length;

      apiMock.accountIdentityVerdict.mockResolvedValue({
        status: 'verified',
        expected: 'work@example.com',
        detected: 'work@example.com',
        configDir: '/home/test/.claude-personal',
      });
      fireEvent.click(screen.getByRole('button', { name: /re-check account identity/i }));

      await waitFor(() => {
        expect(apiMock.accountIdentityVerdict.mock.calls.length).toBeGreaterThan(callsBefore);
      });
      expect(await screen.findByText(/verified: work@example\.com/i)).toBeTruthy();
    });

    it('self-corrects when the identity changes on disk', async () => {
      const subscribers: ((v: unknown) => void)[] = [];
      const push = (v: unknown) => { for (const cb of subscribers) cb(v); };
      apiMock.subscribeAccountIdentity.mockImplementation(
        (_dir: string, cb: (v: unknown) => void) => {
          subscribers.push(cb);
          return () => {};
        },
      );
      apiMock.listAccounts.mockResolvedValue([WITH_EXPECTATION]);
      apiMock.accountIdentityVerdict.mockResolvedValue({
        status: 'signed-out',
        expected: 'work@example.com',
        detected: null,
        configDir: '/home/test/.claude-personal',
      });

      render(<AccountSettings />);
      await screen.findByText(/not signed in/i);

      push({
        status: 'verified',
        expected: 'work@example.com',
        detected: 'work@example.com',
        configDir: '/home/test/.claude-personal',
      });

      expect(await screen.findByText(/verified: work@example\.com/i)).toBeTruthy();
      expect(screen.queryByText(/not signed in/i)).toBeNull();
    });

    it('never asks for a verdict for an account with no expected_email', async () => {
      apiMock.listAccounts.mockResolvedValue([makeAccount({ expected_email: null })]);

      render(<AccountSettings />);
      await screen.findByText('Personal');

      expect(apiMock.accountIdentityVerdict).not.toHaveBeenCalled();
    });
  });
});

describe('AccountSettings layout', () => {
  it('groups the accounts and the folder check into their own settings cards', async () => {
    render(<AccountSettings />);
    const accounts = await screen.findByRole('region', { name: 'Accounts' });
    expect(within(accounts).getByRole('button', { name: /Add account/ })).toBeTruthy();
    expect((await within(accounts).findAllByTestId('account-card')).length).toBeGreaterThan(0);
    const check = screen.getByRole('region', { name: 'Which account does a folder use?' });
    expect(within(check).getByLabelText('Project path')).toBeTruthy();
  });
});
