// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { readContext, SessionContextDetails } from '@/components/SessionContextDetails';
import type { SessionContextUsage } from '@/lib/api';

afterEach(cleanup);

const usage = (over: Partial<SessionContextUsage>): SessionContextUsage => ({
  categories: [
    { id: 'messages', name: 'Messages', tokens: 40_000, color: 'x' },
    { id: 'free_space', name: 'Free space', tokens: 360_000, color: 'x' },
  ],
  totalTokens: 40_000,
  maxTokens: 400_000,
  rawMaxTokens: 400_000,
  percentage: 10,
  model: 'claude-opus-5-5',
  autocompactSource: 'experiment',
  autoCompactThreshold: 367_000,
  isAutoCompactEnabled: true,
  ...over,
});

const show = (u: SessionContextUsage, modelWindow?: number) => {
  const reading = readContext({ totalTokens: 0, contextLimit: u.maxTokens, contextUsage: u, modelWindow })!;
  render(<SessionContextDetails reading={reading} />);
  return reading;
};

describe('SessionContextDetails auto-compact window', () => {
  it('draws the window below the model maximum, with the area past it marked and a line where it compacts', () => {
    show(usage({}), 1_000_000);
    expect(screen.getByTestId('compact-window-text').textContent).toBe('compacts at 367k · window 400k of 1M · Claude Code auto');
    expect(document.querySelector<HTMLElement>('[data-context-band="Messages"]')!.style.width).toBe('4%');
    expect(document.querySelector<HTMLElement>('[data-context-band="beyond-window"]')!.style.width).toBe('60%');
    expect(screen.getByTestId('compact-marker').style.left).toBe('36.7%');
  });

  it('draws a full window with only the compaction line', () => {
    show(
      usage({
        maxTokens: 1_000_000,
        rawMaxTokens: 1_000_000,
        autocompactSource: 'settings',
        autoCompactThreshold: 967_000,
        categories: [
          { id: 'messages', name: 'Messages', tokens: 40_000, color: 'x' },
          { id: 'free_space', name: 'Free space', tokens: 960_000, color: 'x' },
        ],
      }),
      1_000_000,
    );
    expect(screen.getByTestId('compact-window-text').textContent).toBe('compacts at 967k · full 1M window · your setting');
    expect(document.querySelector('[data-context-band="beyond-window"]')).toBeNull();
    expect(screen.getByTestId('compact-marker').style.left).toBe('96.7%');
  });

  it('draws no line when auto-compact is off', () => {
    show(usage({ isAutoCompactEnabled: false }), 1_000_000);
    expect(screen.queryByTestId('compact-marker')).toBeNull();
  });

  it('adds nothing for a CLI that reports no compaction fields', () => {
    show(usage({ autocompactSource: undefined, autoCompactThreshold: undefined, isAutoCompactEnabled: undefined }), 1_000_000);
    expect(screen.queryByTestId('compact-window-text')).toBeNull();
    expect(screen.queryByTestId('compact-marker')).toBeNull();
    expect(document.querySelector<HTMLElement>('[data-context-band="Messages"]')!.style.width).toBe('10%');
  });

  it('draws used rows from the left edge and leaves deferred rows off the bar', () => {
    show(
      usage({
        categories: [
          { id: 'free_space', name: 'Free space', tokens: 327_000, color: 'x', kind: 'free' },
          { id: 'mcp_tools_deferred', name: 'MCP tools (deferred)', tokens: 68_000, color: 'x', kind: 'deferred', isDeferred: true },
          { id: 'messages', name: 'Messages', tokens: 40_000, color: 'x', kind: 'used' },
          { id: 'autocompact_buffer', name: 'Autocompact buffer', tokens: 33_000, color: 'x', kind: 'buffer' },
        ],
      }),
      1_000_000,
    );
    const bar = screen.getByTestId('context-bar');
    const drawn = [...bar.querySelectorAll<HTMLElement>('[data-context-band]')].map((el) => el.dataset.contextBand);
    expect(drawn).toEqual(['Messages', 'Free space', 'Autocompact buffer', 'beyond-window']);
    expect(screen.getByTestId('context-row-MCP tools (deferred)').textContent).toContain('not in window');
  });

  it('sets the compaction buffer apart from used context and lists the capped area', () => {
    show(
      usage({
        categories: [
          { id: 'messages', name: 'Messages', tokens: 40_000, color: 'x', kind: 'used' },
          { id: 'free_space', name: 'Free space', tokens: 327_000, color: 'x', kind: 'free' },
          { id: 'autocompact_buffer', name: 'Autocompact buffer', tokens: 33_000, color: 'x', kind: 'buffer' },
        ],
      }),
      1_000_000,
    );
    const buffer = document.querySelector<HTMLElement>('[data-context-band="Autocompact buffer"]')!;
    const messages = document.querySelector<HTMLElement>('[data-context-band="Messages"]')!;
    expect(buffer.dataset.bandKind).toBe('buffer');
    expect(buffer.style.boxShadow).not.toBe('');
    expect(messages.style.boxShadow).toBe('');
    const rows = [...document.querySelectorAll<HTMLElement>('[data-testid^="context-row-"]')].map((el) => el.dataset.testid);
    expect(rows).toEqual(['context-row-Messages', 'context-row-Free space', 'context-row-Autocompact buffer', 'context-row-beyond-window']);
    expect(screen.getByTestId('context-row-beyond-window').textContent).toContain('600,000');
  });

  it('lists no capped area when the full window is in use', () => {
    show(usage({ maxTokens: 1_000_000, rawMaxTokens: 1_000_000, autoCompactThreshold: 967_000 }), 1_000_000);
    expect(screen.queryByTestId('context-row-beyond-window')).toBeNull();
  });
});
