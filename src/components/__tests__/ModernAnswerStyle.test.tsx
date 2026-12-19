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
    // The chip shares its row with a remote prompt's note.
    const block = chip.parentElement?.parentElement as HTMLElement;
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
    expect(badge).not.toHaveClass('modern-prompt-chip');
    expect(badge).not.toHaveClass('text-white');
    expect(badge).toHaveClass('size-6');
    expect(badge.querySelector('svg.lucide-star')).toHaveClass('size-3.5');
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

  function renderPrompt(promptStyle: 'card' | 'line', item: ModernItem, remoteNote?: string) {
    useRemotePromptsStore.setState({ uuids: { r1: true } });
    const config = createDefaultConfig();
    config.modern = { ...config.modern, promptStyle, ...(remoteNote !== undefined && { remoteNote }) };
    return render(
      <MessageRenderingPreviewProvider config={config}>
        <ModernTranscriptItem item={item} live={false} ctx={ctx} />
      </MessageRenderingPreviewProvider>,
    );
  }

  it('notes above the card where the prompt came from, keeping the person badge', () => {
    const { container } = renderPrompt('card', remote);
    const card = container.querySelector('.modern-prompt') as HTMLElement;
    const note = container.querySelector('[data-remote-prompt]') as HTMLElement;
    expect(note).toHaveTextContent('Originated on Claude.ai');
    expect(note.firstElementChild).toHaveClass('lucide-cloud', 'size-2.5');
    expect(note).toHaveClass('text-[9px]', 'text-foreground', 'whitespace-nowrap');
    expect(card.querySelector('[data-prompt-badge]')).toHaveAttribute('aria-label', 'User prompt');
    expect(container.querySelector('.lucide-monitor-smartphone')).toBeNull();
  });

  // A short prompt is narrower than its note: in the flow, the note widens the card instead of running into the badge.
  it('stacks the note over the card in one column, flush right and clear of the badge, so a short card grows to fit it', () => {
    const { container } = renderPrompt('card', remote);
    const card = container.querySelector('.modern-prompt') as HTMLElement;
    const note = container.querySelector('[data-remote-prompt]') as HTMLElement;
    const column = card.parentElement as HTMLElement;
    expect(note.parentElement).toBe(column);
    expect(note.nextElementSibling).toBe(card);
    expect(column).toHaveClass('grid', 'max-w-[80%]');
    expect(note).toHaveClass('justify-self-end', 'ml-7');
    expect(note).not.toHaveClass('absolute');
    expect(card).not.toHaveClass('max-w-[80%]');
  });

  it('sets the note beside the chip in line style, with no icon in the margin', () => {
    const { container } = renderPrompt('line', remote);
    const note = container.querySelector('[data-remote-prompt]') as HTMLElement;
    expect(note).toHaveTextContent('Originated on Claude.ai');
    expect(note.parentElement?.querySelector(':scope > [data-prompt-chip]')).not.toBeNull();
    // The row spans the prompt, so the note ends where the prompt does.
    expect(note.parentElement).toHaveClass('justify-between', 'self-stretch');
    expect(note).not.toHaveClass('absolute');
    expect(container.querySelector('.lucide-monitor-smartphone')).toBeNull();
  });

  it('says what the setting says', () => {
    const { container } = renderPrompt('card', remote, 'From my phone');
    expect(container.querySelector('[data-remote-prompt]')).toHaveTextContent('From my phone');
  });

  it('leaves a prompt typed here unmarked in either style', () => {
    expect(renderPrompt('card', local).container.querySelector('[data-remote-prompt]')).toBeNull();
    cleanup();
    expect(renderPrompt('line', local).container.querySelector('[data-remote-prompt]')).toBeNull();
  });
});
