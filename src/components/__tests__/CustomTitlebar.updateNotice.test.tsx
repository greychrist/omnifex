// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, cleanup, screen, waitFor, fireEvent, act } from '@testing-library/react';
import type { CliReviewStatus } from '@/lib/api';

vi.mock('framer-motion', () => ({
  motion: new Proxy(
    {},
    {
      get: (_, key) => {
        const Tag = key as string;
        // eslint-disable-next-line @typescript-eslint/no-require-imports -- vi.mock factory hoisted before module imports settle.
        const React = require('react');
        return React.forwardRef(({ children, ...rest }: any, ref: unknown) => {
          const { initial: _initial, animate: _animate, exit: _exit, transition: _transition, layout: _layout, whileTap: _whileTap, ...domProps } = rest;
          return React.createElement(Tag, { ...domProps, ref }, children);
        });
      },
    },
  ),
  AnimatePresence: ({ children }: any) => children,
}));

vi.mock('@/components/TabStatusPopover', () => ({ TabStatusPopover: () => null }));

const getClaudeCliReviewStatus = vi.fn<() => Promise<CliReviewStatus | null>>();
const checkForUpdate = vi.fn<() => Promise<unknown>>();
const downloadUpdate = vi.fn<(url: string, asset: string) => Promise<string>>();
const installUpdate = vi.fn<(f: string, v: string, o?: unknown) => Promise<unknown>>();
const notifyClaudeCliRelease = vi.fn<(v: string) => Promise<boolean>>();
const clicks = vi.hoisted(() => ({ emit: (_: unknown) => {} }));

vi.mock('@/lib/api', () => ({
  CLI_RELEASE_NOTICE_ID_PREFIX: 'claude-cli-update:',
  api: {
    getAppVersion: () => Promise.resolve('0.4.152'),
    checkForUpdate: () => checkForUpdate(),
    downloadUpdate: (u: string, a: string) => downloadUpdate(u, a),
    installUpdate: (f: string, v: string, o?: unknown) => installUpdate(f, v, o),
    cancelInstall: () => Promise.resolve({ success: true }),
    getClaudeCliReviewStatus: () => getClaudeCliReviewStatus(),
    updateClaudeCli: () => Promise.resolve({}),
    notifyClaudeCliRelease: (v: string) => notifyClaudeCliRelease(v),
    onNotificationClicked: (cb: (d: unknown) => void) => { clicks.emit = cb; return () => {}; },
    onSessionInFlightCount: () => () => {},
    onUpdateProgress: () => () => {},
    onInstallStatus: () => () => {},
    brainActiveRun: () => Promise.resolve(null),
    onBrainRunProgress: () => () => {},
  },
}));

import { CustomTitlebar, BACKGROUND_CHECK_MS } from '@/components/CustomTitlebar';

const status = (over: Partial<CliReviewStatus> = {}): CliReviewStatus => ({
  installed_version: '2.1.322',
  reviewed_version: '2.1.322',
  checked_version: '2.1.322',
  unreviewed: false,
  latest_version: '2.1.322',
  upgrade_available: false,
  repo_dir: null,
  ...over,
});
const newer = () => status({ latest_version: '2.1.323', upgrade_available: true });

const APP_RELEASE = {
  available: true,
  version: '0.4.153',
  downloadUrl: 'https://example.invalid/x.zip',
  assetName: 'OmniFex-darwin-arm64-0.4.153.zip',
  releaseUrl: 'https://example.invalid/tag',
};
const ZIP = '/tmp/omnifex-update/OmniFex-darwin-arm64-0.4.153.zip';

const trigger = () => document.querySelector<HTMLButtonElement>('[data-updates-trigger]')!;
const icon = () => document.querySelector('[data-updates-download-icon]')!;
const upgradeIcon = () => document.querySelector('[data-updates-upgrade-icon]')!;
const popoverOpen = () => document.querySelector('[data-app-update-row]') !== null;
const settle = (ms = 1000) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.stubEnv('DEV', false);
  getClaudeCliReviewStatus.mockReset().mockResolvedValue(status());
  checkForUpdate.mockReset().mockResolvedValue(null);
  downloadUpdate.mockReset().mockResolvedValue(ZIP);
  installUpdate.mockReset().mockResolvedValue(undefined);
  notifyClaudeCliRelease.mockReset().mockResolvedValue(true);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  cleanup();
});

describe('CustomTitlebar — new Claude Code release notification', () => {
  it('announces a newly published release found by the launch check', async () => {
    getClaudeCliReviewStatus.mockResolvedValue(newer());
    render(<CustomTitlebar />);
    await settle();
    expect(notifyClaudeCliRelease).toHaveBeenCalledTimes(1);
    expect(notifyClaudeCliRelease).toHaveBeenCalledWith('2.1.323');
  });

  it('does not re-announce the same version on later checks', async () => {
    getClaudeCliReviewStatus.mockResolvedValue(newer());
    render(<CustomTitlebar />);
    await settle();
    fireEvent.click(trigger());
    await settle();
    await settle(BACKGROUND_CHECK_MS);
    expect(notifyClaudeCliRelease).toHaveBeenCalledTimes(1);
  });

  it('announces again when a still newer release appears', async () => {
    getClaudeCliReviewStatus.mockResolvedValue(newer());
    render(<CustomTitlebar />);
    await settle();
    getClaudeCliReviewStatus.mockResolvedValue(status({ latest_version: '2.1.324', upgrade_available: true }));
    await settle(BACKGROUND_CHECK_MS);
    expect(notifyClaudeCliRelease).toHaveBeenLastCalledWith('2.1.324');
  });

  it('says nothing when the registry could not be reached', async () => {
    getClaudeCliReviewStatus.mockResolvedValue(status({ latest_version: null, upgrade_available: false }));
    render(<CustomTitlebar />);
    await settle();
    expect(notifyClaudeCliRelease).not.toHaveBeenCalled();
    expect(icon().getAttribute('data-tone')).toBeNull();
  });

  it('opens the Updates popover when its notification is clicked', async () => {
    render(<CustomTitlebar />);
    await settle();
    expect(popoverOpen()).toBe(false);

    act(() => { clicks.emit({ tabId: null, id: 'claude-cli-update:2.1.323' }); });
    await waitFor(() => { expect(popoverOpen()).toBe(true); });
  });

  it('ignores clicks on other notifications', async () => {
    render(<CustomTitlebar />);
    await settle();
    act(() => { clicks.emit({ tabId: 'tab-1', id: null }); });
    act(() => { clicks.emit({ tabId: null, id: 'some-mod:1' }); });
    await settle(100);
    expect(popoverOpen()).toBe(false);
  });
});

describe('CustomTitlebar — background check', () => {
  it('re-checks both updates hourly without the popover, and without spinning', async () => {
    render(<CustomTitlebar />);
    await settle();
    const cli = getClaudeCliReviewStatus.mock.calls.length;
    const app = checkForUpdate.mock.calls.length;

    await act(async () => { await vi.advanceTimersByTimeAsync(BACKGROUND_CHECK_MS); });
    expect(getClaudeCliReviewStatus.mock.calls.length).toBe(cli + 1);
    expect(checkForUpdate.mock.calls.length).toBe(app + 1);
    expect(upgradeIcon().getAttribute('class') ?? '').not.toMatch(/animate-spin/);
  });

  it('turns the download icon amber, not green, for a Claude Code release found in the background', async () => {
    render(<CustomTitlebar />);
    await settle();
    expect(icon().getAttribute('data-tone')).toBeNull();
    expect(icon().getAttribute('class') ?? '').not.toMatch(/animate-pulse/);
    expect(document.querySelector('[data-updates-ring]')).toBeNull();
    getClaudeCliReviewStatus.mockResolvedValue(newer());
    await settle(BACKGROUND_CHECK_MS);
    expect(icon().getAttribute('data-tone')).toBe('amber');
    expect(icon().getAttribute('class')).toMatch(/text-amber-500/);
    expect(icon().getAttribute('class')).not.toMatch(/emerald/);
    expect(icon().getAttribute('class')).toMatch(/animate-pulse/);
    // Inline, never a `ring-*` utility: styles.css forces `box-shadow: none
    // !important` on those, which jsdom cannot see.
    const ring = document.querySelector<HTMLElement>('[data-updates-ring]');
    expect(ring?.getAttribute('class')).toMatch(/animate-pulse/);
    expect(ring?.getAttribute('class') ?? '').not.toMatch(/\bring-/);
    expect(ring?.getAttribute('style') ?? '').toMatch(/amber/);
    expect(ring?.getAttribute('class')).toMatch(/-inset-px/);
  });
});

describe('CustomTitlebar — Updates button colors', () => {
  const ring = () => document.querySelector<HTMLElement>('[data-updates-ring]');
  const tones = () => ({
    button: ring()?.getAttribute('data-tone') ?? null,
    download: icon().getAttribute('data-tone'),
    upgrade: upgradeIcon().getAttribute('data-tone'),
  });
  const cliAhead = (over: Partial<CliReviewStatus> = {}) =>
    status({ installed_version: '2.1.323', latest_version: '2.1.323', unreviewed: true, ...over });
  const show = async () => { render(<CustomTitlebar />); await settle(); };

  it('puts the download icon left of the upgrade icon', async () => {
    await show();
    expect(icon().compareDocumentPosition(upgradeIcon()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('has no colors when nothing is waiting', async () => {
    await show();
    expect(tones()).toEqual({ button: null, download: null, upgrade: null });
  });

  it('is amber with an amber download icon while a Claude Code release waits', async () => {
    getClaudeCliReviewStatus.mockResolvedValue(newer());
    await show();
    expect(tones()).toEqual({ button: 'amber', download: 'amber', upgrade: null });
  });

  it('turns only the download icon green once Claude Code is upgraded', async () => {
    getClaudeCliReviewStatus.mockResolvedValue(cliAhead());
    await show();
    expect(tones()).toEqual({ button: 'amber', download: 'emerald', upgrade: null });
  });

  it('stays amber after the release is marked checked, until a build carries it', async () => {
    getClaudeCliReviewStatus.mockResolvedValue(cliAhead({ checked_version: '2.1.323', unreviewed: false }));
    await show();
    expect(tones()).toEqual({ button: 'amber', download: 'emerald', upgrade: null });
  });

  it('turns the upgrade icon amber while the OmniFex release is downloading', async () => {
    getClaudeCliReviewStatus.mockResolvedValue(cliAhead());
    checkForUpdate.mockResolvedValue(APP_RELEASE);
    downloadUpdate.mockReturnValue(new Promise<string>(() => {}));
    await show();
    expect(tones()).toEqual({ button: 'amber', download: 'emerald', upgrade: 'amber' });
  });

  it('keeps the upgrade icon amber after a failed OmniFex download', async () => {
    checkForUpdate.mockResolvedValue(APP_RELEASE);
    downloadUpdate.mockRejectedValue(new Error('offline'));
    await show();
    expect(tones()).toEqual({ button: 'amber', download: 'emerald', upgrade: 'amber' });
  });

  it('is green all over once the checked release has its OmniFex build downloaded', async () => {
    getClaudeCliReviewStatus.mockResolvedValue(cliAhead({ checked_version: '2.1.323', unreviewed: false }));
    checkForUpdate.mockResolvedValue(APP_RELEASE);
    await show();
    expect(tones()).toEqual({ button: 'emerald', download: 'emerald', upgrade: 'emerald' });
    expect(ring()?.getAttribute('style') ?? '').toMatch(/emerald/);
    expect(upgradeIcon().getAttribute('class')).toMatch(/text-emerald-500/);
  });

  it('is green all over for an OmniFex release when Claude Code is already matched', async () => {
    checkForUpdate.mockResolvedValue(APP_RELEASE);
    await show();
    expect(tones()).toEqual({ button: 'emerald', download: 'emerald', upgrade: 'emerald' });
  });

  it('keeps the button amber over a downloaded OmniFex build that predates the installed Claude Code', async () => {
    getClaudeCliReviewStatus.mockResolvedValue(cliAhead());
    checkForUpdate.mockResolvedValue(APP_RELEASE);
    await show();
    expect(tones()).toEqual({ button: 'amber', download: 'emerald', upgrade: 'emerald' });
  });

  it('goes back to amber when a newer Claude Code release lands over a downloaded OmniFex build', async () => {
    getClaudeCliReviewStatus.mockResolvedValue(newer());
    checkForUpdate.mockResolvedValue(APP_RELEASE);
    await show();
    expect(tones()).toEqual({ button: 'amber', download: 'amber', upgrade: 'emerald' });
  });

  it('leaves the download icon plain when Claude Code status is unknown', async () => {
    getClaudeCliReviewStatus.mockResolvedValue(null);
    checkForUpdate.mockResolvedValue(APP_RELEASE);
    await show();
    expect(tones()).toEqual({ button: 'emerald', download: null, upgrade: 'emerald' });
  });
});

describe('CustomTitlebar — OmniFex update', () => {
  const installButton = () => document.querySelector<HTMLButtonElement>('[data-app-update-install]');
  const retryButton = () => document.querySelector<HTMLButtonElement>('[data-app-update-retry]');

  it('downloads a new release on its own and offers one Install button in the popover', async () => {
    checkForUpdate.mockResolvedValue(APP_RELEASE);
    render(<CustomTitlebar />);
    await settle();
    expect(downloadUpdate).toHaveBeenCalledWith(APP_RELEASE.downloadUrl, APP_RELEASE.assetName);
    expect(upgradeIcon().getAttribute('data-tone')).toBe('emerald');
    expect(upgradeIcon().getAttribute('class')).toMatch(/animate-pulse/);

    fireEvent.click(trigger());
    await settle();
    expect(screen.getByText('OmniFex 0.4.152 → 0.4.153 ready')).toBeTruthy();
    fireEvent.click(installButton()!);
    await settle(0);
    expect(installUpdate).toHaveBeenCalledWith(ZIP, '0.4.153', undefined);
  });

  it('keeps a downloaded update across later checks', async () => {
    checkForUpdate.mockResolvedValue(APP_RELEASE);
    render(<CustomTitlebar />);
    await settle();
    fireEvent.click(trigger());           // open: checks again
    await settle();
    await settle(BACKGROUND_CHECK_MS);    // and the hourly check
    expect(downloadUpdate).toHaveBeenCalledTimes(1);
    expect(installButton()).not.toBeNull();
  });

  it('offers a retry after a failed download, and retries on the next check', async () => {
    checkForUpdate.mockResolvedValue(APP_RELEASE);
    downloadUpdate.mockRejectedValueOnce(new Error('offline'));
    render(<CustomTitlebar />);
    await settle();
    fireEvent.click(trigger());
    await settle();
    // Opening the popover was itself a check, so the retry already ran.
    expect(downloadUpdate).toHaveBeenCalledTimes(2);
    expect(installButton()).not.toBeNull();

    cleanup();
    downloadUpdate.mockReset().mockRejectedValue(new Error('offline'));
    render(<CustomTitlebar />);
    await settle();
    fireEvent.click(trigger());
    await settle();
    expect(screen.getByText(/download failed/)).toBeTruthy();
    downloadUpdate.mockResolvedValue(ZIP);
    fireEvent.click(retryButton()!);
    await settle(0);
    await waitFor(() => { expect(installButton()).not.toBeNull(); });
  });

  it('does not download in a dev build', async () => {
    vi.stubEnv('DEV', true);
    checkForUpdate.mockResolvedValue(APP_RELEASE);
    render(<CustomTitlebar />);
    await settle();
    expect(downloadUpdate).not.toHaveBeenCalled();
    fireEvent.click(trigger());
    await settle();
    expect(screen.getByText('OmniFex 0.4.152 → 0.4.153 available')).toBeTruthy();
  });

  it('has no update pill outside the popover', async () => {
    checkForUpdate.mockResolvedValue(APP_RELEASE);
    render(<CustomTitlebar />);
    await settle();
    expect(screen.queryByText('Install Update')).toBeNull();
    expect(screen.queryByText('Update Available!')).toBeNull();
    expect(document.querySelector('[data-updates-indicator]')).toBeNull();
  });
});
