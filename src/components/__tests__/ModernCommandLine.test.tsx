// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import type { JsonlNode } from '@/types/jsonl';
import type { ModernItem } from '@/lib/modernGrouping';

vi.mock('@/hooks', () => ({
  useTheme: () => ({ theme: 'gray', setTheme: () => {}, isLoading: false }),
}));

import { ModernTranscriptItem, type ModernRowContext } from '@/components/transcript-modern/ModernTranscriptItem';
import { MessageRenderingPreviewProvider } from '@/contexts/MessageRenderingContext';
import { createDefaultConfig } from '@/lib/messageRenderingConfig';

afterEach(() => { cleanup(); });

const node = { kind: 'user', userKind: 'local-command', receivedAt: '2026-12-27T10:00:00Z', raw: { type: 'user', message: { content: [] } } } as unknown as JsonlNode;

function command(name: string, args?: string): ModernItem {
  return { kind: 'prompt', key: 'u', node, text: args ? `${name} ${args}` : name, command: { name, args } };
}

function draw(item: ModernItem, ctx: Partial<ModernRowContext> = {}) {
  return render(<ModernTranscriptItem item={item} live={false} ctx={{ tabId: 't', ...ctx }} />);
}

describe('Modern command line', () => {
  it('draws a slash command as a line in plain words on the right, with a line leading into it over a wash that ends in its icon block, with no bubble or badge', () => {
    const { container } = draw(command('/compact', 'keep the plan'));
    expect(container.querySelector('[data-command-rail]')).toHaveClass('modern-command-wash');
    expect(container.querySelector('[data-command-rail]')!.firstElementChild).toHaveAttribute('data-lead-in');
    expect(container.querySelector('[data-command-icon] svg.lucide-scissors')).not.toBeNull();
    expect(container.querySelectorAll('[data-command-rail] svg')).toHaveLength(1);
    expect(screen.getByText('Compact').closest('[data-slot="trace-line"]')).not.toBeNull();
    expect(screen.getByText('keep the plan')).toBeInTheDocument();
    expect(container.querySelector('.modern-prompt, .modern-prompt-line, [data-prompt-badge]')).toBeNull();
    expect(container.querySelector('.modern-hover-row')).toHaveClass('items-end');
  });

  it('gives Recap the icon its answer has', () => {
    const { container } = draw(command('/recap'));
    expect(container.querySelector('[data-command-rail] svg.lucide-history')).not.toBeNull();
  });

  const iconColor = (c: HTMLElement) => (c.querySelector('[data-command-rail]') as HTMLElement).style.getPropertyValue('--command-accent');

  it('colors the icon of /model and /effort as the pickers do, and a bare /model as any command', () => {
    expect(iconColor(draw(command('/model', 'fable')).container)).toBe('#a855f7');
    cleanup();
    expect(iconColor(draw(command('/effort', 'high')).container)).toBe('var(--color-yellow-600)');
    cleanup();
    const plain = iconColor(draw(command('/recap')).container);
    cleanup();
    expect(iconColor(draw(command('/model')).container)).toBe(plain);
  });

  it('draws the icon and color chosen for a command in Settings', () => {
    const config = createDefaultConfig();
    config.modern.commands = [{ name: 'mac-health', icon: 'HeartPulse', color: '#22c55e' }];
    const { container } = render(
      <MessageRenderingPreviewProvider config={config}>
        <ModernTranscriptItem item={command('/mac-health')} live={false} ctx={{ tabId: 't' }} />
      </MessageRenderingPreviewProvider>,
    );
    expect(container.querySelector('[data-command-rail] svg.lucide-heart-pulse')).not.toBeNull();
    expect(iconColor(container)).toBe('#22c55e');
  });

  // Right-aligned names differ in length, so an icon before the name landed somewhere new on every row.
  it('puts the icon after the name, at the same edge on every row', () => {
    const { container } = draw(command('/compact'));
    const rail = container.querySelector('[data-command-rail]')!;
    expect(rail.lastElementChild).toHaveAttribute('data-command-icon');
  });

  it('leaves the name in the text color, so only the icon is tinted', () => {
    draw(command('/model', 'fable'));
    expect(screen.getByText('Model').style.color).toBe('');
    expect(screen.getByText('Model')).toHaveClass('text-foreground');
  });

  it('tints a model or effort value, and leaves other arguments dim', () => {
    draw(command('/model', 'fable'));
    expect(screen.getByText('fable').style.color).toBe('rgb(168, 85, 247)');
    cleanup();
    draw(command('/effort', 'high'));
    expect(screen.getByText('high').style.color).toBe('var(--color-yellow-600)');
    cleanup();
    draw(command('/compact', 'keep the plan'));
    expect(screen.getByText('keep the plan').style.color).toBe('');
  });

  it('names a skill in words, without its plugin prefix', () => {
    draw(command('/superpowers:writing-plans'));
    expect(screen.getByText('Writing plans')).toBeInTheDocument();
  });

  it('folds long arguments behind their first line', () => {
    draw(command('/review', 'first line\nsecond line'));
    expect(screen.queryByText(/second line/)).toBeNull();
    expect(screen.getByText('first line…')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Review/ }));
    expect(screen.queryByText('first line…')).toBeNull();
    // Muted text is too faint over the wash.
    expect(screen.getByText(/second line/).parentElement).toHaveClass('text-foreground/85');
  });

  it('keeps Resend, Copy and Raw JSON', () => {
    draw(command('/compact'), { onResend: () => {} });
    for (const name of ['Resend message', 'Copy', 'View raw JSON']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
  });
});

describe('Modern CLI review prompt', () => {
  it('draws the update review as one line that opens onto its prompt', () => {
    const text = '# Claude Code release review\n\nthe method';
    const { container } = draw({ kind: 'prompt', key: 'u', node, text, cliReview: { from: '2.1.350', to: '2.1.358' } });
    expect(container.querySelector('.modern-prompt')).toBeNull();
    expect(container.querySelector('[data-command-rail]')).not.toBeNull();
    expect(screen.getByText('2.1.350 → 2.1.358')).toBeInTheDocument();
    expect(screen.queryByText(/the method/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Claude Code release review/ }));
    expect(screen.getByText(/the method/)).toBeInTheDocument();
  });
});

describe("Claude's side", () => {
  const rows: [string, ModernItem][] = [
    ['an answered question', { kind: 'question', key: 'q', node, input: { questions: [{ question: 'Which?', options: [] }] } }],
    ['a recap', { kind: 'recap', key: 'r', node, text: 'So far' }],
    ['a stop', { kind: 'notice', key: 'n', node, tone: 'stop', text: 'Response interrupted' }],
    ['a compaction', { kind: 'compaction', key: 'c', node, detail: 'manual' }],
    ['a thought', { kind: 'work', key: 'w', nodes: [node], entries: [{ type: 'thinking', key: 't', node, text: 'Hm', ms: null, tokens: 208 }] }],
  ];
  it.each(rows)('leaves %s off the rail: the rail marks something you did', (_name, item) => {
    const { container } = draw(item);
    expect(container.querySelector('svg')).not.toBeNull();
    expect(container.querySelector('[data-command-rail]')).toBeNull();
  });
});

describe('Modern control changes', () => {
  const line = { icon: 'Settings' as const, title: 'Model', detail: 'opus' };

  it('puts a model, effort or permission switch on the right', () => {
    const change = { kind: 'control-change', control: 'model', value: 'opus', sessionId: 's', receivedAt: '' } as JsonlNode;
    const { container } = draw({ kind: 'line', key: 'l', node: change, line });
    expect(container.querySelector('[data-record-row]')).toHaveClass('items-end');
    expect(container.querySelector('[data-command-rail]')).not.toBeNull();
  });

  it('leaves every other record on the left', () => {
    const other = { kind: 'system', subtype: 'status', sessionId: 's', receivedAt: '', raw: { type: 'system' } } as unknown as JsonlNode;
    const { container } = draw({ kind: 'line', key: 'l', node: other, line });
    expect(container.querySelector('[data-record-row]')).toHaveClass('items-start');
    expect(container.querySelector('[data-command-rail]')).toBeNull();
  });
});
