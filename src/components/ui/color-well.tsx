import * as React from 'react';
import { cn } from '@/lib/utils';

export interface ColorWellProps {
  value: string;
  label: string;
  onChange?: (color: string) => void;
  /** Once, when the picker settles: for a change that is saved as it is made. */
  onCommit?: (color: string) => void;
  disabled?: boolean;
  className?: string;
}

// The native picker takes only #rrggbb.
export function toPickerHex(color: string): string {
  const hex = color.trim().toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(hex)) return `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
  if (/^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(hex)) return hex.slice(0, 7);
  return '#888888';
}

export function ColorWell({ value, label, onChange, onCommit, disabled, className }: ColorWellProps): React.JSX.Element {
  const ref = React.useRef<HTMLInputElement>(null);
  const [draft, setDraft] = React.useState<string | null>(null);
  const handlers = React.useRef({ onChange, onCommit });
  handlers.current = { onChange, onCommit };
  const reported = React.useRef<string | null>(null);

  React.useEffect(() => { setDraft(null); }, [value]);

  // React's onChange is the input event; the native change event is the only "settled" signal.
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const settled = (): void => {
      const next = el.value.toLowerCase();
      if (reported.current !== next) {
        reported.current = next;
        handlers.current.onChange?.(next);
      }
      handlers.current.onCommit?.(next);
    };
    el.addEventListener('change', settled);
    return () => { el.removeEventListener('change', settled); };
  }, []);

  return (
    <input
      ref={ref}
      type="color"
      aria-label={label}
      title={label}
      disabled={disabled}
      value={draft ?? toPickerHex(value)}
      onInput={(e) => {
        const next = e.currentTarget.value.toLowerCase();
        setDraft(next);
        reported.current = next;
        onChange?.(next);
      }}
      onChange={() => {}}
      className={cn(
        'h-8 w-9 shrink-0 cursor-pointer rounded-md border border-border bg-background p-1',
        'focus:outline-none focus:ring-1 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
    />
  );
}
