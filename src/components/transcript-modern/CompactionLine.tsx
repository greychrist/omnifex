import * as React from 'react';
import { ChevronRightIcon, ScissorsIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DividerLine, MessageResponse } from './primitives';

export function CompactionLine({ detail, summary }: { detail: string; summary?: string }) {
  const [open, setOpen] = React.useState(false);
  const label = (
    <>
      <ScissorsIcon aria-hidden="true" className="h-4 w-4" />
      <span className="font-medium text-foreground">Compacted conversation</span>
      {detail && <span className="tabular-nums">{detail}</span>}
    </>
  );
  const row = 'inline-flex flex-wrap items-center justify-center gap-x-2';
  if (!summary) return <DividerLine><span className={row}>{label}</span></DividerLine>;
  return (
    <div className="flex w-full min-w-0 flex-col">
      <DividerLine>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className={cn(row, 'cursor-pointer transition-colors outline-none hover:text-foreground focus-visible:text-foreground')}
        >
          {label}
          <ChevronRightIcon aria-hidden="true" className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-90')} />
        </button>
      </DividerLine>
      {open && (
        <div className="mt-2 mb-1 min-w-0 text-sm leading-relaxed break-words text-muted-foreground">
          <MessageResponse>{summary}</MessageResponse>
        </div>
      )}
    </div>
  );
}
