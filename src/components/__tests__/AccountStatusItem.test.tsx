// @vitest-environment jsdom
import * as React from 'react';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import type { SessionVerification } from '@/lib/accountVerification';
import type { RateLimitSnapshot, SessionCostSnapshot } from '@/lib/api';

const accountsRef: { color: string | null; icon: string | null; type: string | null } = {
  color: '#3b82f6',
  icon: null,
  type: 'max',
};
vi.mock('@/contexts/AccountsContext', () => ({
  useAccounts: () => ({
    accounts: [],
    refresh: async () => {},
    getColor: () => accountsRef.color,
    getIcon: () => accountsRef.icon,
    getAccountType: () => accountsRef.type,
  }),
}));
vi.mock('@/hooks', () => ({ useTheme: () => ({ theme: 'gray', setTheme: async () => {} }) }));
const { loginExpiry } = vi.hoisted(() => ({ loginExpiry: { value: null as string | null } }));
vi.mock('@/lib/api', () => ({
  api: {
    claudeLogout: vi.fn(),
    accountLoginExpiry: vi.fn(async () => ({ expiresAt: loginExpiry.value, checkedAt: 'x' })),
    subscribeAccountIdentity: vi.fn(() => () => {}),
  },
}));
vi.mock('@/lib/platform', () => ({ platform: { isDesktop: true } }));
vi.mock('../ClaudeSignInModal', () => ({ ClaudeSignInModal: () => null }));
vi.mock('../claude-code-session/UsageDetailPopover', () => ({
  UsageDetailPopover: (props: {
    trigger: React.ReactNode;
    open: boolean;
    onOpenChange: (open: boolean) => void;
  }) => (
    <div>
      <div onClick={() => { props.onOpenChange(!props.open); }}>{props.trigger}</div>
      {props.open && <div data-testid="usage-detail" />}
    </div>
  ),
}));

import { AccountStatusItem } from '../AccountStatusItem';

const verified: SessionVerification = {
  status: 'verified',
  needsRestart: false,
  expected: 'me@me.com',
  detected: 'me@me.com',
};

const snapshot = (type: string) => (utilization: number, status: RateLimitSnapshot['status'] = 'allowed'): RateLimitSnapshot => ({
  account_name: 'Personal',
  rate_limit_type: type,
  status,
  utilization,
  resets_at: null,
  observed_at: Date.now(),
});
const fiveHour = snapshot('five_hour');
const sevenDay = snapshot('seven_day');

const cost = (totalUsd: number): SessionCostSnapshot => ({
  totalUsd,
  estimated: false,
  breakdown: { inputUsd: 0, outputUsd: 0, cacheReadUsd: 0, cacheWriteUsd: 0 },
  subagentUsd: 0,
  byModel: [],
  tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  bySubagent: {},
});

const usage = { data: null, loading: false, refresh: vi.fn(async () => {}), sessionCost: null, subagentCost: null };

const base = {
  accountName: 'Personal',
  agent: 'claude' as const,
  verification: verified,
  configDir: '/Users/me/.claude-personal',
  matchType: 'path_rule',
  matchDetail: '~/Repos/personal',
  usage,
};

beforeEach(() => {
  loginExpiry.value = null;
  accountsRef.color = '#3b82f6';
  accountsRef.icon = null;
  accountsRef.type = 'max';
});
afterEach(() => { cleanup(); });

const accountButton = (): HTMLElement => screen.getByRole('button', { name: /^account/i });
const usageButton = (): HTMLElement => screen.getByRole('button', { name: /^(usage|cost),/i });

describe('AccountStatusItem', () => {
  describe('the readout', () => {
    it('reads icon, "account", then name: type', () => {
      render(<AccountStatusItem {...base} />);
      const btn = accountButton();
      expect(btn.querySelector('svg')).toBeTruthy();
      expect(screen.getByText('account').className).toContain('opacity-70');
      expect(screen.getByTestId('account-item-name').textContent).toBe('Personal: max');
    });

    it('leaves the type off when the account has none', () => {
      accountsRef.type = null;
      render(<AccountStatusItem {...base} />);
      expect(screen.getByTestId('account-item-name').textContent).toBe('Personal');
    });

    it('wears the account color', () => {
      render(<AccountStatusItem {...base} />);
      expect(accountButton().style.color).toBe('rgb(59, 130, 246)');
    });

    it('falls back to a name-hashed color class when the account has none', () => {
      accountsRef.color = null;
      render(<AccountStatusItem {...base} />);
      expect(accountButton().className).toMatch(/\btext-\w+-400\b/);
    });

    it.each([
      ['verified', /signed in as the expected account/i],
      ['mismatch', /different account/i],
      ['signed-out', /not signed in/i],
    ] as const)('shows the %s shield', (status, label) => {
      render(<AccountStatusItem {...base} verification={{ ...verified, status }} />);
      expect(screen.getByRole('img', { name: label })).toBeTruthy();
    });

    it('shows the expired-sign-in shield over a verified config dir', () => {
      render(
        <AccountStatusItem
          {...base}
          sessionAuthFailure={{ at: '2026-09-29T19:43:40Z', text: 'expired' }}
        />,
      );
      expect(screen.getByRole('img', { name: /sign-in expired/i })).toBeTruthy();
    });

    it('shows no shield for an account with no expected email', () => {
      render(<AccountStatusItem {...base} verification={null} />);
      expect(screen.queryByRole('img')).toBeNull();
    });

    it('seats the remote item after the account and before usage, with a divider on each side', () => {
      const { container } = render(
        <AccountStatusItem {...base} fiveHourRateLimit={fiveHour(42)} remote={<span data-testid="remote">remote off</span>} />,
      );
      const remote = screen.getByTestId('remote');
      const before = container.querySelector('[data-testid="account-remote-divider"]');
      const after = container.querySelector('[data-testid="account-usage-divider"]');
      expect(before && after).toBeTruthy();
      const follows = (a: Node, b: Node) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
      expect(follows(accountButton(), before!)).toBe(true);
      expect(follows(before!, remote)).toBe(true);
      expect(follows(remote, after!)).toBe(true);
      expect(follows(after!, usageButton())).toBe(true);
    });

    it('has no remote divider without a remote item', () => {
      const { container } = render(<AccountStatusItem {...base} />);
      expect(container.querySelector('[data-testid="account-remote-divider"]')).toBeNull();
    });

    it('separates account and usage with a divider and labels the usage', () => {
      const { container } = render(<AccountStatusItem {...base} fiveHourRateLimit={fiveHour(42)} />);
      const divider = container.querySelector('[data-testid="account-usage-divider"]');
      expect(divider).toBeTruthy();
      expect(accountButton().compareDocumentPosition(divider!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(divider!.compareDocumentPosition(usageButton()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      const label = usageButton().querySelector('[data-testid="usage-label"]');
      expect(label?.textContent).toBe('usage');
      expect(label?.className).toContain('opacity-70');
    });

    it('labels a cost-based account\'s readout "cost"', () => {
      render(<AccountStatusItem {...base} hasCost />);
      const button = usageButton();
      expect(button.querySelector('[data-testid="usage-label"]')?.textContent).toBe('cost');
      expect(button.getAttribute('aria-label')).toBe('cost, this session');
    });

    it('makes both buttons block-level so they centre with the plain readouts', () => {
      render(<AccountStatusItem {...base} fiveHourRateLimit={fiveHour(42)} />);
      for (const b of [accountButton(), usageButton()]) {
        expect(b.className).toMatch(/(^|\s)flex(\s|$)/);
        expect(b.className).not.toMatch(/\binline-flex\b/);
      }
    });
  });

  describe('usage', () => {
    it('shows the 5-hour and weekly percentages on a time-limited account', () => {
      render(<AccountStatusItem {...base} fiveHourRateLimit={fiveHour(42)} sevenDayRateLimit={sevenDay(18)} />);
      expect(screen.getByTestId('account-item-usage').textContent).toBe('42%');
      expect(screen.getByTestId('account-item-usage-week').textContent).toBe('18%');
      expect(usageButton().querySelector('svg.lucide-clock')).toBeTruthy();
      expect(usageButton().querySelector('svg.lucide-calendar-days')).toBeTruthy();
    });

    it('draws the window icons a size smaller than the bar\'s other icons', () => {
      render(<AccountStatusItem {...base} fiveHourRateLimit={fiveHour(42)} sevenDayRateLimit={sevenDay(18)} />);
      for (const sel of ['svg.lucide-clock', 'svg.lucide-calendar-days']) {
        const cls = usageButton().querySelector(sel)!.getAttribute('class')!;
        expect(cls).toMatch(/(^|\s)h-3(\s|$)/);
        expect(cls).toMatch(/(^|\s)w-3(\s|$)/);
      }
    });

    it('colors the weekly percentage by its own level', () => {
      render(<AccountStatusItem {...base} fiveHourRateLimit={fiveHour(10)} sevenDayRateLimit={sevenDay(95)} />);
      expect(screen.getByTestId('account-item-usage').className).toContain('text-foreground');
      expect(screen.getByTestId('account-item-usage-week').className).toContain('text-red-400');
    });

    it('shows a dash for a window with no snapshot yet', () => {
      render(<AccountStatusItem {...base} fiveHourRateLimit={fiveHour(42)} sevenDayRateLimit={null} />);
      expect(screen.getByTestId('account-item-usage-week').textContent).toBe('—');
    });

    it.each([
      [30, 'text-foreground'],
      [60, 'text-yellow-400'],
      [80, 'text-orange-400'],
      [95, 'text-red-400'],
    ] as const)('colors %s%% like the rate-limit widget does', (pct, cls) => {
      render(<AccountStatusItem {...base} fiveHourRateLimit={fiveHour(pct)} />);
      expect(screen.getByTestId('account-item-usage').className).toContain(cls);
    });

    it.each([
      [30, false],
      [60, false],
      [80, false],
      [95, true],
    ] as const)('pulses %s%%: %s', (pct, pulses) => {
      render(<AccountStatusItem {...base} fiveHourRateLimit={fiveHour(pct)} sevenDayRateLimit={sevenDay(10)} />);
      expect(screen.getByTestId('account-item-usage').classList.contains('animate-pulse')).toBe(pulses);
      expect(screen.getByTestId('account-item-usage-week').classList.contains('animate-pulse')).toBe(false);
    });

    it('pulses a rejected window', () => {
      render(<AccountStatusItem {...base} fiveHourRateLimit={fiveHour(20, 'rejected')} />);
      expect(screen.getByTestId('account-item-usage').classList.contains('animate-pulse')).toBe(true);
    });

    it('shows only the week when the account has no 5-hour window', () => {
      render(<AccountStatusItem {...base} fiveHourRateLimit={null} sevenDayRateLimit={sevenDay(18)} />);
      expect(screen.queryByTestId('account-item-usage')).toBeNull();
      expect(usageButton().querySelector('svg.lucide-clock')).toBeNull();
      expect(screen.getByTestId('account-item-usage-week').textContent).toBe('18%');
      expect(usageButton().getAttribute('aria-label')).toBe('usage, current week');
      expect(usageButton().getAttribute('title')).not.toMatch(/5h/);
    });

    it('shows a dash for the week before the first rate-limit snapshot', () => {
      render(<AccountStatusItem {...base} />);
      expect(screen.queryByTestId('account-item-usage')).toBeNull();
      expect(screen.getByTestId('account-item-usage-week').textContent).toBe('—');
    });

    it('shows the dollars spent on a cost-based account', () => {
      render(<AccountStatusItem {...base} hasCost usage={{ ...usage, sessionCost: cost(1.234) }} />);
      expect(screen.getByTestId('account-item-usage').textContent).toBe('1.23');
      expect(usageButton().querySelector('svg.lucide-dollar-sign')).toBeTruthy();
      expect(usageButton().querySelector('svg.lucide-clock')).toBeNull();
      expect(screen.queryByTestId('account-item-usage-week')).toBeNull();
    });
  });

  describe('sign-in expiry', () => {
    const inDays = (d: number) => new Date(Date.now() + d * 24 * 60 * 60 * 1000 + 60_000).toISOString();

    it('marks the account when the sign-in ends within ten days', async () => {
      loginExpiry.value = inDays(4);
      render(<AccountStatusItem {...base} />);
      const mark = await screen.findByRole('img', { name: /sign-in ends in 4 days/i });
      expect(mark.getAttribute('class')).toContain('text-amber-500');
      expect(accountButton().getAttribute('aria-label')).toMatch(/sign-in ends in 4 days/i);
    });

    it('marks it red and pulsing in the last two days, and once expired', async () => {
      loginExpiry.value = inDays(-1);
      render(<AccountStatusItem {...base} />);
      const mark = await screen.findByRole('img', { name: /sign-in expired/i });
      expect(mark.getAttribute('class')).toContain('text-red-500');
      expect(mark.getAttribute('class')).toContain('animate-pulse');
    });

    it('shows no mark when the end is far off, but the popover still gives the date', async () => {
      loginExpiry.value = '2099-11-27T11:18:46.996Z';
      render(<AccountStatusItem {...base} />);
      fireEvent.click(accountButton());
      expect(await screen.findByText('Sign-in ends')).toBeTruthy();
      expect(screen.getByTestId('login-expiry-date').textContent).toMatch(/2099/);
      expect(screen.queryByRole('img', { name: /sign-in ends/i })).toBeNull();
    });

    it('says nothing for a Codex account', async () => {
      loginExpiry.value = inDays(1);
      render(<AccountStatusItem {...base} agent="codex" />);
      fireEvent.click(accountButton());
      await waitFor(() => expect(screen.getByText('/Users/me/.claude-personal')).toBeTruthy());
      expect(screen.queryByText('Sign-in ends')).toBeNull();
    });
  });

  describe('the popovers', () => {
    it('opens the account details from the name', () => {
      render(<AccountStatusItem {...base} />);
      fireEvent.click(accountButton());
      expect(screen.getByText('/Users/me/.claude-personal')).toBeTruthy();
      expect(screen.getByText('path rule')).toBeTruthy();
      expect(screen.queryByTestId('usage-detail')).toBeNull();
    });

    it('opens the usage detail from the usage', () => {
      render(<AccountStatusItem {...base} fiveHourRateLimit={fiveHour(42)} />);
      fireEvent.click(usageButton());
      expect(screen.getByTestId('usage-detail')).toBeTruthy();
      expect(screen.queryByText('/Users/me/.claude-personal')).toBeNull();
    });
  });
});
