import * as React from 'react';
import type { LineAccent, ModernLine } from '@/lib/modernLines';
import { modelOwnColor, screenChartMode } from '@/lib/costChartPalette';
import { IconRenderer } from '@/components/settings-panels/appearance/iconMap';
import {
  Trace,
  TraceBoxedIcon,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from './trace';

function Body({ line }: { line: ModernLine }) {
  return line.mono
    ? <pre className="font-mono text-xs leading-relaxed whitespace-pre-wrap break-words">{line.body}</pre>
    : <p className="whitespace-pre-wrap break-words">{line.body}</p>;
}

function accentColor(accent: LineAccent | undefined): string | undefined {
  if (!accent) return undefined;
  if (accent.kind === 'css') return accent.color;
  return modelOwnColor(accent.model, screenChartMode()) ?? undefined;
}

export function RecordLine({ line, boxed = false }: { line: ModernLine; boxed?: boolean }) {
  const [open, setOpen] = React.useState(false);
  const color = accentColor(line.accent);
  const accent = color ? { color } : undefined;
  const head = (
    <TraceLine status={line.tone}>
      {boxed
        ? <TraceBoxedIcon color={color}><IconRenderer name={line.icon} className="size-3" /></TraceBoxedIcon>
        : <TraceIcon style={accent}><IconRenderer name={line.icon} /></TraceIcon>}
      <TraceTitle {...(boxed ? { className: 'text-foreground' } : { style: accent })}>{line.title}</TraceTitle>
      {line.detail && <TraceDescription style={boxed && line.tintDetail ? accent : undefined} className="min-w-0 shrink truncate">{line.detail}</TraceDescription>}
      {line.preview && !open && <TraceDescription className="min-w-0 shrink truncate">{line.preview}</TraceDescription>}
    </TraceLine>
  );
  if (!line.body) return <Trace data-record-line>{head}</Trace>;
  if (line.fold) {
    return (
      <Trace data-record-line>
        <TraceCollapsible open={open} onOpenChange={setOpen}>
          <TraceCollapsibleTrigger>{head}</TraceCollapsibleTrigger>
          {open && <TraceCollapsibleContent><Body line={line} /></TraceCollapsibleContent>}
        </TraceCollapsible>
      </Trace>
    );
  }
  return (
    <Trace data-record-line>
      {head}
      <div className="ml-[7px] min-w-0 border-l border-border pr-1 pl-4 text-sm leading-relaxed break-words text-muted-foreground">
        <Body line={line} />
      </div>
    </Trace>
  );
}
