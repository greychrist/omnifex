import * as React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@/lib/utils';
import { cardRadiusStyle } from '@/lib/accentStyle';
import { useMessageRenderingConfig } from '@/contexts/MessageRenderingContext';
import { useTheme } from '@/hooks';
import { getClaudeSyntaxTheme } from '@/lib/claudeSyntaxTheme';
import { buildMarkdownComponents } from '@/lib/markdownComponents';

// A stable reference: ReactMarkdown re-parses when `remarkPlugins` is new.
const REMARK_PLUGINS = [remarkGfm];

export function Shimmer({ children }: { children: string }) {
  return (
    <span className="modern-shimmer" style={{ '--modern-shimmer-spread': `${children.length * 2}px` } as React.CSSProperties}>
      {children}
    </span>
  );
}

export function Message({ from, children, ...props }: Omit<React.ComponentProps<'div'>, 'className'> & { from: 'user' | 'assistant' }) {
  return (
    <div className={cn('modern-hover-row group flex w-full flex-col gap-1.5', from === 'user' ? 'items-end' : 'items-start')} {...props}>
      {children}
    </div>
  );
}

/** A point in the session, not a turn: centered between two rules. */
export function DividerLine({ children, ...props }: Omit<React.ComponentProps<'div'>, 'className'>) {
  const rule = <span data-divider-rule aria-hidden="true" className="h-px min-w-6 flex-1 bg-foreground/20" />;
  return (
    <div data-slot="divider-line" className="flex w-full items-center gap-3 py-4 text-xs text-muted-foreground" {...props}>
      {rule}
      {children}
      {rule}
    </div>
  );
}

export function UserBubble({
  children,
  chip,
  badge,
  note,
}: {
  children: React.ReactNode;
  chip?: React.ReactNode;
  badge?: React.ReactNode;
  note?: React.ReactNode;
}) {
  const { config } = useMessageRenderingConfig();
  if (config.modern.promptStyle === 'line') {
    return (
      <div className="flex max-w-[80%] flex-col items-start gap-1.5">
        <div className="flex items-center justify-between gap-2 self-stretch">
          {chip}
          {note}
        </div>
        <div className={cn('modern-prompt-line py-1 pl-4 text-sm leading-relaxed break-words text-foreground', !config.modern.promptColorEnabled && 'modern-card-plain')}>
          {children}
        </div>
      </div>
    );
  }
  return (
    <div className="flex w-full items-start justify-end">
      {/* One column: a remote prompt's note sits in it, so a card shorter than its note widens to the note's width. */}
      <div className="grid max-w-[80%]">
        {note}
        {/* Tint and border live in `.modern-prompt` (styles.css): the unlayered `* { border-color }` reset beats border-color utilities. */}
        <div
          className={cn(
            'modern-prompt relative px-3 py-2.5 text-sm leading-relaxed break-words text-foreground',
            config.modern.promptColorEnabled
              ? config.modern.promptShadow && 'modern-card-shadow'
              : 'modern-card-plain',
          )}
          style={cardRadiusStyle(config)}
        >
          {badge}
          {children}
        </div>
      </div>
    </div>
  );
}

export const MessageResponse = React.memo(function MessageResponse({ children }: { children: string }) {
  const { theme } = useTheme();
  const components = React.useMemo(() => buildMarkdownComponents(getClaudeSyntaxTheme(theme)), [theme]);
  return (
    // Sized in styles.css: the unlayered .prose rules beat utilities here.
    <div className="modern-answer prose prose-sm dark:prose-invert w-full max-w-none text-foreground">
      <ReactMarkdown remarkPlugins={REMARK_PLUGINS} components={components}>{children}</ReactMarkdown>
    </div>
  );
});

export function MessageActions({ from, children }: { from: 'user' | 'assistant'; children: React.ReactNode }) {
  return (
    <div
      data-message-actions
      className={cn(
        'flex h-6 items-center gap-1 text-xs text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100',
        from === 'user' && 'justify-end',
      )}
    >
      {children}
    </div>
  );
}
