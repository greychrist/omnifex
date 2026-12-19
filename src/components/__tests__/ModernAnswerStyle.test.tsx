// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup } from '@testing-library/react';
import type { JsonlNode } from '@/types/jsonl';
import type { ModernItem } from '@/lib/modernGrouping';
import type { TurnFooter } from '@/lib/modernTurnFooter';

vi.mock('@/hooks/useLayoutMode', () => ({ useLayoutMode: () => ({ touch: false }) }));
vi.mock('@/hooks', () => ({
  useTheme: () => ({ theme: 'gray', setTheme: () => {}, isLoading: false }),
}));

import { ModernTranscriptItem, type ModernRowContext } from '@/components/transcript-modern/ModernTranscriptItem';
import { MessageRenderingPreviewProvider } from '@/contexts/MessageRenderingContext';
import { createDefaultConfig } from '@/lib/messageRenderingConfig';
import { useRemotePromptsStore } from '@/stores/remotePromptsStore';

afterEach(() => { cleanup(); });

const ctx = { lookupsFor: () => ({}), tabId: 't' } as unknown as ModernRowContext;
const node = { kind: 'assistant', raw: { type: 'assistant', message: { content: [] } } } as unknown as JsonlNode;
const item = { kind: 'text', key: 't', node, text: 'All done.' } as ModernItem;
const footer: TurnFooter = { ms: 1000, steps: 2, usd: 0.12 };

function renderWith(answerStyle: 'card' | 'line') {
  const config = createDefaultConfig();
  config.modern = { ...config.modern, answerStyle };
  return render(
    <MessageRenderingPreviewProvider config={config}>
      <ModernTranscriptItem item={item} live={false} ctx={ctx} footer={footer} />
    </MessageRenderingPreviewProvider>,
  );
}

describe('Modern answer style', () => {
  it('draws the answer in the card by default', () => {
    const { container } = renderWith('card');
    expect(screen.getByText('All done.').closest('.modern-final-card')).not.toBeNull();
    expect(container.querySelector('.modern-final-line')).toBeNull();
  });

  it('draws only a bar on the left in line style, keeping the chip and the Done line', () => {
    const { container } = renderWith('line');
    const line = screen.getByText('All done.').closest('.modern-final-line');
    expect(line).not.toBeNull();
    expect(container.querySelector('.modern-final-card')).toBeNull();
    expect(line).not.toHaveClass('modern-card-shadow');
    expect(container.querySelector('[data-final-chip]')).not.toBeNull();
    expect(container.querySelector('[data-turn-footer]')).not.toBeNull();
  });

  it('sets the answer 16px off the bar, as the other ruled text is', () => {
    renderWith('line');
    const line = screen.getByText('All done.').closest('.modern-final-line');
    expect(line).toHaveClass('pl-4');
    expect(line).not.toHaveClass('pl-3');
  });
});

describe('Modern user prompt style', () => {
  const prompt = { kind: 'prompt', key: 'p', node, text: 'Fix the login bug.' } as ModernItem;
  function renderPrompt(promptStyle: 'card' | 'line') {
    const config = createDefaultConfig();
    config.modern = { ...config.modern, promptStyle };
    return render(
      <MessageRenderingPreviewProvider config={config}>
        <ModernTranscriptItem item={prompt} live={false} ctx={ctx} />
      </MessageRenderingPreviewProvider>,
    );
  }

  it('draws the prompt in its card by default', () => {
    const { container } = renderPrompt('card');
    expect(screen.getByText('Fix the login bug.').closest('.modern-prompt')).not.toBeNull();
    expect(container.querySelector('.modern-prompt-line')).toBeNull();
  });

  it('draws the answer line in line style, bar and text on the left, with no fill or shadow', () => {
    const { container } = renderPrompt('line');
    const line = screen.getByText('Fix the login bug.').closest('.modern-prompt-line');
    expect(line).not.toBeNull();
    expect(container.querySelector('.modern-prompt')).toBeNull();
    expect(line).not.toHaveClass('modern-card-shadow');
    expect(line).toHaveClass('pl-4');
    expect(line).not.toHaveClass('pr-4');
    expect(line).not.toHaveClass('text-right');
  });

  it('sets the chip over the start of the line, and the pair at the right of the row', () => {
    const { container } = renderPrompt('line');
    const line = container.querySelector('.modern-prompt-line') as HTMLElement;
    const chip = container.querySelector('[data-prompt-chip]') as HTMLElement;
    const block = chip.parentElement as HTMLElement;
    expect(block.contains(line)).toBe(true);
    expect(block).toHaveClass('items-start');
    expect(block).toHaveClass('max-w-[80%]');
    expect(block.parentElement).toHaveClass('items-end');
  });

  it('heads the line with a User prompt chip in the User prompt icon', () => {
    const config = createDefaultConfig();
    config.modern = { ...config.modern, promptStyle: 'line' };
    config.kinds['user.prompt'] = { icon: 'Star' };
    const { container } = render(
      <MessageRenderingPreviewProvider config={config}>
        <ModernTranscriptItem item={prompt} live={false} ctx={ctx} />
      </MessageRenderingPreviewProvider>,
    );
    const chip = container.querySelector('[data-prompt-chip]') as HTMLElement;
    expect(chip).toHaveTextContent('User prompt');
    expect(chip.querySelector('svg.lucide-star')).not.toBeNull();
  });

  it('has no chip in card style', () => {
    const { container } = renderPrompt('card');
    expect(container.querySelector('[data-prompt-chip]')).toBeNull();
  });

  it("badges the card's top-left corner with the User prompt icon, icon only", () => {
    const config = createDefaultConfig();
    config.modern = { ...config.modern, promptStyle: 'card' };
    config.kinds['user.prompt'] = { icon: 'Star' };
    const { container } = render(
      <MessageRenderingPreviewProvider config={config}>
        <ModernTranscriptItem item={prompt} live={false} ctx={ctx} />
      </MessageRenderingPreviewProvider>,
    );
    const card = container.querySelector('.modern-prompt') as HTMLElement;
    const badge = container.querySelector('[data-prompt-badge]') as HTMLElement;
    expect(badge.parentElement).toBe(card);
    expect(card).toHaveClass('relative');
    expect(badge).toHaveClass('modern-prompt-badge', 'absolute', 'left-0', 'top-0', '-translate-x-1/2', '-translate-y-1/2');
    // The card's own colors (styles.css), not the chip's tint and white that the remote mark also wears.
    expect(badge).not.toHaveClass('modern-prompt-chip');
    expect(badge).not.toHaveClass('text-white');
    expect(badge.querySelector('svg.lucide-star')).not.toBeNull();
    expect(badge).toHaveTextContent('');
    expect(badge).toHaveAttribute('aria-label', 'User prompt');
  });

  it('has no corner badge in line style, where the chip says it', () => {
    const { container } = renderPrompt('line');
    expect(container.querySelector('[data-prompt-badge]')).toBeNull();
  });
});

describe('Modern prompt sent from claude.ai', () => {
  const remoteNode = { kind: 'user', raw: { type: 'user', uuid: 'r1', message: { content: 'From my phone.' } } } as unknown as JsonlNode;
  const remote = { kind: 'prompt', key: 'r', node: remoteNode, text: 'From my phone.' } as ModernItem;
  const local = { kind: 'prompt', key: 'l', node: { ...remoteNode, raw: { type: 'user', uuid: 'l1', message: { content: 'Typed here.' } } }, text: 'Typed here.' } as ModernItem;

  afterEach(() => { useRemotePromptsStore.setState({ uuids: {} }); });

  function renderPrompt(promptStyle: 'card' | 'line', item: ModernItem) {
    useRemotePromptsStore.setState({ uuids: { r1: true } });
    const config = createDefaultConfig();
    config.modern = { ...config.modern, promptStyle };
    return render(
      <MessageRenderingPreviewProvider config={config}>
        <ModernTranscriptItem item={item} live={false} ctx={ctx} />
      </MessageRenderingPreviewProvider>,
    );
  }

  it("turns the card's corner badge into the Remote Control badge, with nothing beside the card", () => {
    const { container } = renderPrompt('card', remote);
    const marks = container.querySelectorAll('[data-remote-prompt]');
    expect(marks).toHaveLength(1);
    const badge = marks[0] as HTMLElement;
    expect(badge).toHaveAttribute('data-prompt-badge');
    expect(badge.parentElement).toBe(container.querySelector('.modern-prompt'));
    // The complement of the card's own colors (styles.css), never the person icon.
    expect(badge).toHaveClass('modern-prompt-badge', 'modern-remote-badge');
    expect(badge).toHaveAttribute('aria-label', 'Sent from claude.ai');
    expect(badge.querySelector('svg.lucide-monitor-smartphone')).not.toBeNull();
    expect(badge.querySelector('svg.lucide-user')).toBeNull();
    expect(container.querySelector('.modern-remote-mark')).toBeNull();
  });

  it("keeps the person in a local card's badge", () => {
    const { container } = renderPrompt('card', local);
    const badge = container.querySelector('[data-prompt-badge]') as HTMLElement;
    expect(badge).not.toHaveClass('modern-remote-badge');
    expect(badge).toHaveAttribute('aria-label', 'User prompt');
  });

  it('hangs the same icon beside the line in line style, outside the chip and the bar', () => {
    const { container } = renderPrompt('line', remote);
    const marks = container.querySelectorAll('[data-remote-prompt]');
    expect(marks).toHaveLength(1);
    const mark = marks[0] as HTMLElement;
    expect(mark).toHaveClass('modern-remote-mark');
    expect(mark).toHaveClass('absolute');
    expect(mark).toHaveClass('right-full');
    // 16 px from the bar, as the text is on the other side (`pl-4` on the line).
    expect(mark).toHaveClass('mr-4');
    expect(container.querySelector('.modern-prompt-line')).toHaveClass('pl-4');
    expect(mark).toHaveClass('rounded-full', 'size-6');
    expect(mark.querySelector('svg.lucide-monitor-smartphone')).toHaveClass('size-3.5');
    expect(mark.closest('[data-prompt-chip]')).toBeNull();
    expect(mark.closest('.modern-prompt-line')).toBeNull();
    expect(mark.parentElement?.querySelector(':scope > .modern-prompt-line')).not.toBeNull();
  });

  it('leaves a prompt typed here unmarked in either style', () => {
    expect(renderPrompt('card', local).container.querySelector('[data-remote-prompt]')).toBeNull();
    cleanup();
    expect(renderPrompt('line', local).container.querySelector('[data-remote-prompt]')).toBeNull();
  });
});
